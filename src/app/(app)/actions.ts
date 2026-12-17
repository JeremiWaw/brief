"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { one, query } from "@/lib/db";
import { discoverFeed } from "@/lib/feeds/discover";
import { feedUrlFor } from "@/lib/feeds/adapters";
import { CATEGORIES, WATCHLIST_DISCOVERY_COOLDOWN_MINUTES } from "@/lib/catalog";
import { currentLang } from "@/lib/i18n-server";
import { LANG_COOKIE, tr } from "@/lib/i18n";
import { guessLanguage, normalizeForSearch } from "@/lib/text";

export type ActionState = { ok?: string; error?: string } | null;

const MAX_SOURCES = 150;
const MAX_FOLLOWS = 50;

const categorySlug = z.enum(CATEGORIES.map((c) => c.slug) as [string, ...string[]]);
const sourceRole = z.enum(["news", "commentary"]);
const perspective = z.string().trim().max(40).transform((s) => s || null);

function splitTerms(s: string): string[] {
  return [...new Set(s.split(/[,\n]/).map((t) => t.trim()).filter((t) => t.length >= 2 && t.length <= 80))].slice(0, 20);
}

function quoteTerm(t: string): string {
  return t.includes(" ") ? `"${t}"` : t;
}

export async function setTheme(theme: string) {
  const user = await requireUser();
  const value = z.enum(["system", "light", "dark"]).parse(theme);
  await query(`update user_preferences set theme = $2, updated_at = now() where owner_id = $1`, [user.id, value]);
  revalidatePath("/", "layout");
}

export async function setLanguage(lang: string) {
  const user = await requireUser();
  const value = z.enum(["pl", "en"]).parse(lang);
  await query(`update user_preferences set language = $2, updated_at = now() where owner_id = $1`, [user.id, value]);
  (await cookies()).set(LANG_COOKIE, value, { path: "/", sameSite: "lax", maxAge: 400 * 86400, secure: process.env.NODE_ENV === "production" });
  revalidatePath("/", "layout");
}

export async function saveSections(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const interest: Record<string, number> = {};
  const commentary: Record<string, boolean> = {};
  for (const c of CATEGORIES) {
    const level = Number(form.get(`show:${c.slug}`) ?? 1);
    if (level === 0 || level === 2) interest[c.slug] = level;
    commentary[c.slug] = form.get(`commentary:${c.slug}`) === "on";
  }
  await query(
    `update user_preferences set category_interest = $2::jsonb, commentary = $3::jsonb, updated_at = now() where owner_id = $1`,
    [user.id, JSON.stringify(interest), JSON.stringify(commentary)],
  );
  revalidatePath("/", "layout");
  return { ok: tr(await currentLang()).settings.saved };
}

export async function addSource(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const t = tr(await currentLang()).settings;
  const input = String(form.get("url") ?? "").trim().slice(0, 500);
  const category = categorySlug.safeParse(form.get("category"));
  const role = sourceRole.safeParse(form.get("role") ?? "news");
  if (!input) return { error: t.errUrl };
  if (!category.success || !role.success) return { error: t.errCategory };
  const count = await one<{ n: number }>(`select count(*)::int n from sources where owner_id = $1`, [user.id]);
  if ((count?.n ?? 0) >= MAX_SOURCES) return { error: t.errLimit };
  let found;
  try {
    found = await discoverFeed(input);
  } catch {
    return { error: t.errDiscover };
  }
  const name = String(form.get("name") ?? "").trim().slice(0, 80) || found.title || new URL(found.feedUrl).hostname;
  const language = found.language ?? guessLanguage(found.sampleTitles);
  const row = await one<{ id: string }>(
    `insert into sources(owner_id, name, category_slug, adapter, config, feed_url, site_url, language, priority, role)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,3,$9) on conflict do nothing returning id`,
    [user.id, name, category.data, found.adapter, JSON.stringify(found.config), found.feedUrl, found.siteUrl, language, role.data],
  );
  if (!row) return { error: t.errExists };
  revalidatePath("/settings");
  return { ok: t.added(name, found.itemCount) };
}

const sourceUpdate = z.object({
  id: z.uuid(),
  enabled: z.literal("on").optional(),
  priority: z.coerce.number().int().min(1).max(5),
  role: sourceRole,
  perspective,
});

export async function updateSource(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const t = tr(await currentLang()).settings;
  const parsed = sourceUpdate.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) {
    const badPerspective = parsed.error.issues.some((i) => i.path[0] === "perspective");
    return { error: badPerspective ? t.errPerspective : t.errSource };
  }
  const d = parsed.data;
  await query(
    `update sources set enabled = $3 and status = 'active', priority = $4, role = $5, perspective = $6 where id = $1 and owner_id = $2`,
    [d.id, user.id, d.enabled === "on", d.priority, d.role, d.perspective],
  );
  revalidatePath("/", "layout");
  return { ok: t.saved };
}

export async function deleteSource(form: FormData) {
  const user = await requireUser();
  await query(`delete from sources where id = $1 and owner_id = $2`, [z.uuid().parse(form.get("id")), user.id]);
  revalidatePath("/", "layout");
}

const followSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(80),
  terms: z.string().max(1000).default(""),
  exclusions: z.string().max(1000).default(""),
  discovery: z.literal("on").optional(),
  category: categorySlug.default("world"),
});

export async function saveFollow(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const t = tr(await currentLang()).follows;
  const parsed = followSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: t.errName };
  const d = parsed.data;
  const terms = splitTerms(d.terms || d.name);
  if (!terms.length) return { error: t.errTerms };
  const exclusions = splitTerms(d.exclusions);
  const nameKey = normalizeForSearch(d.name) || d.name.toLowerCase();
  const id = d.id ?? null;

  if (!id) {
    const count = await one<{ n: number }>(`select count(*)::int n from watchlist_items where owner_id = $1`, [user.id]);
    if ((count?.n ?? 0) >= MAX_FOLLOWS) return { error: t.errLimit };
  }
  const clash = await one(`select 1 from watchlist_items where owner_id = $1 and name_key = $2 and ($3::uuid is null or id <> $3)`, [user.id, nameKey, id]);
  if (clash) return { error: t.errDuplicate };

  const row = id
    ? await one<{ id: string; discovery_source_id: string | null }>(
        `update watchlist_items set name = $3, name_key = $4, terms = $5::text[], exclusions = $6::text[], updated_at = now()
         where id = $1 and owner_id = $2 returning id, discovery_source_id`,
        [id, user.id, d.name, nameKey, terms, exclusions],
      )
    : await one<{ id: string; discovery_source_id: string | null }>(
        `insert into watchlist_items(owner_id, name, name_key, terms, exclusions) values ($1,$2,$3,$4::text[],$5::text[])
         on conflict (owner_id, name_key) do nothing returning id, discovery_source_id`,
        [user.id, d.name, nameKey, terms, exclusions],
      );
  if (!row) return { error: id ? t.errName : t.errDuplicate };

  if (d.discovery === "on") await upsertDiscovery(user.id, row.id, row.discovery_source_id, d.name, d.category, terms, exclusions);
  else if (row.discovery_source_id) await query(`delete from sources where id = $1 and owner_id = $2`, [row.discovery_source_id, user.id]);

  revalidatePath("/", "layout");
  return { ok: id ? t.updated : t.added };
}

async function upsertDiscovery(ownerId: string, followId: string, sourceId: string | null, name: string, category: string, terms: string[], exclusions: string[]) {
  const q = [terms.map(quoteTerm).join(" OR "), ...exclusions.map((e) => `-${quoteTerm(e)}`), "when:7d"].join(" ");
  const config = { query: q.slice(0, 300), hl: "en-US", gl: "US" };
  const feedUrl = feedUrlFor("google_news", config);
  const sourceName = `Follow: ${name}`;
  if (sourceId) {
    await query(
      `update sources set config = $3::jsonb, feed_url = $4, category_slug = $5, name = $6, etag = null, last_modified = null, last_attempt_at = null
       where id = $1 and owner_id = $2`,
      [sourceId, ownerId, JSON.stringify(config), feedUrl, category, sourceName],
    );
    return;
  }
  const src = await one<{ id: string }>(
    `insert into sources(owner_id, name, category_slug, adapter, config, feed_url, site_url, language, is_discovery, priority, cooldown_minutes, status_note)
     values ($1,$2,$3,'google_news',$4::jsonb,$5,'https://news.google.com/','en',true,2,$6,'Follow web search via unofficial Google News query feed.')
     on conflict do nothing returning id`,
    [ownerId, sourceName, category, JSON.stringify(config), feedUrl, WATCHLIST_DISCOVERY_COOLDOWN_MINUTES],
  );
  if (src) await query(`update watchlist_items set discovery_source_id = $3 where id = $1 and owner_id = $2`, [followId, ownerId, src.id]);
}

export async function deleteFollow(form: FormData) {
  const user = await requireUser();
  const row = await one<{ discovery_source_id: string | null }>(
    `delete from watchlist_items where id = $1 and owner_id = $2 returning discovery_source_id`,
    [z.uuid().parse(form.get("id")), user.id],
  );
  if (row?.discovery_source_id) await query(`delete from sources where id = $1 and owner_id = $2`, [row.discovery_source_id, user.id]);
  revalidatePath("/", "layout");
}
