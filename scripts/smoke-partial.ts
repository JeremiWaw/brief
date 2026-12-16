/** Live check: failing/unsafe sources fail in isolation; healthy sources and cached articles are unaffected. Needs DATABASE_URL. */
import { query, one, closeDb } from "../src/lib/db";
import { seedOwner } from "../src/lib/seed";
import { refreshStep } from "../src/lib/ingest/refresh";

async function main() {
  const u = (await one<{ id: string }>(`insert into users(email) values ('partial@test.local') on conflict (email) do update set email = excluded.email returning id`))!;
  await seedOwner(u.id);
  // Keep three healthy sources plus two bad ones.
  await query(`update sources set enabled = (name in ('BBC News – World','TVN24','GitHub Blog')) where owner_id = $1`, [u.id]);
  await query(
    `insert into sources(owner_id, name, category_slug, adapter, config, feed_url, enabled) values
     ($1,'Broken 404','world','rss','{}','https://www.bbc.co.uk/this-feed-does-not-exist.xml',true),
     ($1,'Blocked internal','world','rss','{}','http://169.254.169.254/latest/meta-data/',true)
     on conflict do nothing`,
    [u.id],
  );
  const before = (await one<{ n: number }>(`select count(*)::int n from articles where owner_id = $1`, [u.id]))!.n;
  const r = await refreshStep(u.id, "manual");
  for (const s of r.results) console.log(`${s.ok ? "ok " : "ERR"} ${s.name.padEnd(20)} +${s.newArticles} ${s.error ?? ""}`);
  const after = (await one<{ n: number }>(`select count(*)::int n from articles where owner_id = $1`, [u.id]))!.n;
  console.log({ before, after, remaining: r.remaining });
  const health = await query(`select name, consecutive_failures, last_error is not null as has_error, lease_until is null as released from sources where owner_id = $1 and enabled`, [u.id]);
  console.log(health);
  const again = await refreshStep(u.id, "manual");
  console.log("immediate second manual refresh fetched:", again.results.length, "(cooldown should make this 0)");
  await closeDb();
}
main();
