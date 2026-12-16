"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { query, one } from "@/lib/db";
import { discoverFeed } from "@/lib/feeds/discover";
import { feedUrlFor } from "@/lib/feeds/adapters";
import { CATEGORIES, WATCHLIST_DISCOVERY_COOLDOWN_MINUTES } from "@/lib/catalog";
import { generateArticleSummary } from "@/lib/ai/summary";

export type ActionState = { ok?: string; error?: string } | null;

const categorySlug = z.enum(CATEGORIES.map((c) => c.slug) as [string, ...string[]]);
const uuid = z.string().uuid();

function splitTerms(s: string): string[] {
  return [...new Set(s.split(/[,\n]/).map((t) => t.trim()).filter((t) => t.length >= 2 && t.length <= 80))].slice(0, 20);
}

// ---------- Preferences ----------

export async function setTheme(theme: string) {
  const user = await requireUser();
  const t = z.enum(["system", "light", "dark"]).parse(theme);
  await query(`update user_preferences set theme = $2, updated_at = now() where owner_id = $1`, [user.id, t]);
  revalidatePath("/", "layout");
}

export async function setViewMode(mode: string) {
  const user = await requireUser();
  const m = z.enum(["grid", "list"]).parse(mode);
  await query(`update user_preferences set view_mode = $2, updated_at = now() where owner_id = $1`, [user.id, m]);
  revalidatePath("/feed");
}

export async function saveInterests(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const interest: Record<string, number> = {};
  const cooldowns: Record<string, number> = {};
  for (const c of CATEGORIES) {
    const v = Number(form.get(`interest:${c.slug}`) ?? 1);
    if ([0, 1, 2].includes(v) && v !== 1) interest[c.slug] = v;
    const cd = Number(form.get(`cooldown:${c.slug}`) ?? 0);
    if (Number.isFinite(cd) && cd >= 15 && cd <= 10080 && cd !== c.cooldownMinutes) cooldowns[c.slug] = Math.round(cd);
  }
  const topics = splitTerms(String(form.get("priorityTopics") ?? ""));
  await query(
    `update user_preferences set category_interest = $2::jsonb, category_cooldowns = $3::jsonb, priority_topics = $4::text[], updated_at = now() where owner_id = $1`,
    [user.id, JSON.stringify(interest), JSON.stringify(cooldowns), topics],
  );
  revalidatePath("/", "layout");
  return { ok: "Preferences saved." };
}

// ---------- Sources ----------

export async function addSource(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const input = String(form.get("url") ?? "").trim().slice(0, 500);
  const cat = categorySlug.safeParse(form.get("category"));
  if (!input) return { error: "Enter a site URL, feed URL, YouTube channel, GitHub repo (owner/repo) or Steam app URL." };
  if (!cat.success) return { error: "Choose a category." };
  const count = await one<{ n: number }>(`select count(*)::int n from sources where owner_id = $1`, [user.id]);
  if ((count?.n ?? 0) >= 150) return { error: "Source limit reached (150)." };
  let found;
  try {
    found = await discoverFeed(input);
  } catch (e) {
    return { error: (e as Error).message.slice(0, 200) };
  }
  const name = String(form.get("name") ?? "").trim().slice(0, 80) || found.title || new URL(found.feedUrl).hostname;
  const res = await one<{ id: string }>(
    `insert into sources(owner_id, name, category_slug, adapter, config, feed_url, site_url, language, priority)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,3) on conflict do nothing returning id`,
    [user.id, name, cat.data, found.adapter, JSON.stringify(found.config), found.feedUrl, found.siteUrl, found.language],
  );
  if (!res) return { error: "That feed is already in your sources." };
  revalidatePath("/settings");
  return { ok: `Added “${name}” (${found.itemCount} items found). It will be fetched on the next refresh.` };
}

export async function updateSource(form: FormData) {
  const user = await requireUser();
  const id = uuid.parse(form.get("id"));
  const enabled = form.get("enabled") === "on";
  const priority = z.coerce.number().int().min(1).max(5).parse(form.get("priority") ?? 3);
  const cat = categorySlug.parse(form.get("category"));
  await query(
    `update sources set enabled = $3 and status = 'active', priority = $4, category_slug = $5 where id = $1 and owner_id = $2`,
    [id, user.id, enabled, priority, cat],
  );
  // Keep stored articles' category in sync so filters stay consistent.
  await query(`update articles set category_slug = $3 where source_id = $1 and owner_id = $2`, [id, user.id, cat]);
  revalidatePath("/", "layout");
}

export async function toggleSource(id: string, enabled: boolean) {
  const user = await requireUser();
  await query(`update sources set enabled = $3 where id = $1 and owner_id = $2 and status = 'active'`, [uuid.parse(id), user.id, enabled]);
  revalidatePath("/", "layout");
}

export async function deleteSource(form: FormData) {
  const user = await requireUser();
  await query(`delete from sources where id = $1 and owner_id = $2`, [uuid.parse(form.get("id")), user.id]);
  revalidatePath("/", "layout");
}

export async function updateDiscoveryQuery(form: FormData) {
  const user = await requireUser();
  const id = uuid.parse(form.get("id"));
  const q = z.string().trim().min(2).max(300).parse(form.get("query"));
  const config = { query: q, hl: "en-US", gl: "US" };
  await query(
    `update sources set config = $3::jsonb, feed_url = $4, etag = null, last_modified = null, last_attempt_at = null
     where id = $1 and owner_id = $2 and adapter = 'google_news'`,
    [id, user.id, JSON.stringify(config), feedUrlFor("google_news", config)],
  );
  revalidatePath("/settings");
}

// ---------- Watchlist ----------

const watchSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["topic", "company", "product", "event"]),
  terms: z.string().max(1000),
  exclusions: z.string().max(1000).optional().default(""),
  discovery: z.string().optional(),
  category: z.string().optional(),
});

export async function saveWatch(_prev: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = watchSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: "Give the watch a name and type." };
  const d = parsed.data;
  const terms = splitTerms(d.terms || d.name);
  if (!terms.length) return { error: "Add at least one search term (2+ characters)." };
  const exclusions = splitTerms(d.exclusions);
  const id = form.get("id") ? uuid.parse(form.get("id")) : null;
  const count = await one<{ n: number }>(`select count(*)::int n from watchlist_items where owner_id = $1`, [user.id]);
  if (!id && (count?.n ?? 0) >= 50) return { error: "Watchlist limit reached (50)." };

  let watchId = id;
  if (id) {
    await query(
      `update watchlist_items set name = $3, kind = $4, terms = $5::text[], exclusions = $6::text[], updated_at = now() where id = $1 and owner_id = $2`,
      [id, user.id, d.name, d.kind, terms, exclusions],
    );
  } else {
    const row = await one<{ id: string }>(
      `insert into watchlist_items(owner_id, name, kind, terms, exclusions) values ($1,$2,$3,$4::text[],$5::text[]) returning id`,
      [user.id, d.name, d.kind, terms, exclusions],
    );
    watchId = row!.id;
  }

  // Optional discovery beyond fixed sources: a Google News query feed for the watch terms.
  const wantDiscovery = d.discovery === "on";
  const existing = await one<{ discovery_source_id: string | null }>(`select discovery_source_id from watchlist_items where id = $1 and owner_id = $2`, [watchId, user.id]);
  if (wantDiscovery) {
    const q = terms.map((t) => (t.includes(" ") ? `"${t}"` : t)).join(" OR ") + (exclusions.length ? " " + exclusions.map((e) => `-${e.includes(" ") ? `"${e}"` : e}`).join(" ") : "") + " when:7d";
    const config = { query: q.slice(0, 300), hl: "en-US", gl: "US" };
    const cat = categorySlug.safeParse(d.category).success ? d.category! : "world";
    if (existing?.discovery_source_id) {
      await query(
        `update sources set config = $3::jsonb, feed_url = $4, category_slug = $5, name = $6, etag = null, last_modified = null, last_attempt_at = null where id = $1 and owner_id = $2`,
        [existing.discovery_source_id, user.id, JSON.stringify(config), feedUrlFor("google_news", config), cat, `Watch: ${d.name}`],
      );
    } else {
      const src = await one<{ id: string }>(
        `insert into sources(owner_id, name, category_slug, adapter, config, feed_url, site_url, language, is_discovery, priority, cooldown_minutes, status_note)
         values ($1,$2,$3,'google_news',$4::jsonb,$5,'https://news.google.com/','en',true,2,$6,'Watchlist discovery via unofficial Google News query feed.')
         on conflict do nothing returning id`,
        [user.id, `Watch: ${d.name}`, cat, JSON.stringify(config), feedUrlFor("google_news", config), WATCHLIST_DISCOVERY_COOLDOWN_MINUTES],
      );
      if (src) await query(`update watchlist_items set discovery_source_id = $3 where id = $1 and owner_id = $2`, [watchId, user.id, src.id]);
    }
  } else if (existing?.discovery_source_id) {
    await query(`delete from sources where id = $1 and owner_id = $2`, [existing.discovery_source_id, user.id]);
  }

  revalidatePath("/", "layout");
  return { ok: id ? "Watch updated." : "Watch added." };
}

export async function deleteWatch(form: FormData) {
  const user = await requireUser();
  const id = uuid.parse(form.get("id"));
  const row = await one<{ discovery_source_id: string | null }>(`delete from watchlist_items where id = $1 and owner_id = $2 returning discovery_source_id`, [id, user.id]);
  if (row?.discovery_source_id) await query(`delete from sources where id = $1 and owner_id = $2`, [row.discovery_source_id, user.id]);
  revalidatePath("/", "layout");
}

// ---------- Article feedback & AI ----------

export async function setFeedback(articleId: string, value: -1 | 0 | 1) {
  const user = await requireUser();
  const id = uuid.parse(articleId);
  if (value === 0) await query(`delete from article_feedback where owner_id = $1 and article_id = $2`, [user.id, id]);
  else
    await query(
      `insert into article_feedback(owner_id, article_id, value) select $1, id, $3 from articles where id = $2 and owner_id = $1
       on conflict (owner_id, article_id) do update set value = excluded.value, created_at = now()`,
      [user.id, id, value],
    );
  revalidatePath(`/article/${id}`);
}

export async function summarizeArticle(articleId: string): Promise<{ error?: string }> {
  const user = await requireUser();
  const res = await generateArticleSummary(user.id, uuid.parse(articleId));
  revalidatePath(`/article/${articleId}`);
  return res.ok ? {} : { error: res.error };
}
