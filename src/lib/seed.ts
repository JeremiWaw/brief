import { query, one } from "./db";
import { CATALOG_VERSION, CATEGORIES, SOURCE_CATALOG, type CatalogEntry } from "./catalog";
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

async function insertCatalogEntry(ownerId: string, s: CatalogEntry) {
  const adapter = s.adapter;
  const feedUrl = adapter === "unsupported" ? null : feedUrlFor(adapter, s.config);
  await query(
    `insert into sources(owner_id, name, category_slug, adapter, config, feed_url, site_url, language, status, status_note, is_discovery, enabled, priority, role, perspective)
     values ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
     on conflict do nothing`,
    [
      ownerId, s.name, s.category, adapter, JSON.stringify(s.config ?? {}), feedUrl, s.siteUrl, s.language,
      s.status ?? "active", s.note ?? null, s.discovery ?? false, feedUrl !== null && (s.enabled ?? true), s.priority ?? 3,
      s.role ?? "news", s.perspective ?? null,
    ],
  );
}

export async function seedOwner(ownerId: string) {
  await seedCategories();
  const existing = await one<{ owner_id: string }>(`select owner_id from user_preferences where owner_id = $1`, [ownerId]);
  if (existing) return syncCatalog(ownerId);
  for (const s of SOURCE_CATALOG) await insertCatalogEntry(ownerId, s);
  await query(`insert into user_preferences(owner_id, catalog_version) values ($1, $2) on conflict do nothing`, [ownerId, CATALOG_VERSION]);
}

export async function syncCatalog(ownerId: string) {
  const claimed = await one<{ prev: number }>(
    `update user_preferences p set catalog_version = $2 from (select catalog_version from user_preferences where owner_id = $1) old
     where p.owner_id = $1 and p.catalog_version < $2 returning old.catalog_version as prev`,
    [ownerId, CATALOG_VERSION],
  );
  if (!claimed) return;
  await seedCategories();
  for (const s of SOURCE_CATALOG) {
    if ((s.since ?? 1) > claimed.prev) await insertCatalogEntry(ownerId, s);
  }
}
