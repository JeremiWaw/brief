import { query, one } from "./db";
import { CATEGORIES, SOURCE_CATALOG } from "./catalog";
import { feedUrlFor } from "./feeds/adapters";

export async function seedCategories() {
  for (const [i, c] of CATEGORIES.entries()) {
    await query(
      `insert into categories(slug, name, sort_order, default_cooldown_minutes) values ($1,$2,$3,$4)
       on conflict (slug) do update set name = excluded.name, sort_order = excluded.sort_order, default_cooldown_minutes = excluded.default_cooldown_minutes`,
      [c.slug, c.name, i, c.cooldownMinutes],
    );
  }
}

/** Idempotent: seeds categories, the validated source catalog and preferences the first time an owner signs in. */
export async function seedOwner(ownerId: string) {
  await seedCategories();
  const existing = await one<{ owner_id: string }>(`select owner_id from user_preferences where owner_id = $1`, [ownerId]);
  if (existing) return;
  for (const s of SOURCE_CATALOG) {
    const supported = s.adapter !== "unsupported";
    const feedUrl = supported ? feedUrlFor(s.adapter as never, s.config) : null;
    await query(
      `insert into sources(owner_id, name, category_slug, adapter, config, feed_url, site_url, language, status, status_note, is_discovery, enabled, priority)
       values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13)
       on conflict do nothing`,
      [
        ownerId, s.name, s.category, s.adapter, JSON.stringify(s.config ?? {}), feedUrl, s.siteUrl, s.language,
        s.status ?? "active", s.note ?? null, s.discovery ?? false, supported && (s.enabled ?? true), s.priority ?? 3,
      ],
    );
  }
  await query(`insert into user_preferences(owner_id) values ($1) on conflict do nothing`, [ownerId]);
}
