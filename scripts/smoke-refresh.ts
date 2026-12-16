/** Smoke test: migrate, seed an owner, run refresh steps against live feeds. Needs DATABASE_URL. */
import { query, one, closeDb } from "../src/lib/db";
import { seedOwner } from "../src/lib/seed";
import { refreshStep } from "../src/lib/ingest/refresh";

async function main() {
  const user = await one<{ id: string }>(
    `insert into users(email) values ('smoke@test.local') on conflict (email) do update set email = excluded.email returning id`,
  );
  await seedOwner(user!.id);
  const trigger = (process.argv[2] as "open" | "manual") ?? "open";
  for (let i = 0; i < 10; i++) {
    const t0 = Date.now();
    const r = await refreshStep(user!.id, trigger);
    console.log(`step ${i}: ${r.results.length} sources in ${Date.now() - t0}ms, remaining ${r.remaining}, skipped ${r.skippedCooldown}`);
    for (const s of r.results) console.log(`  ${s.ok ? "ok " : "ERR"} ${s.name.padEnd(28)} +${s.newArticles}${s.notModified ? " (304)" : ""} ${s.error ?? ""}`);
    if (r.remaining === 0) break;
  }
  const stats = await query(`select count(*)::int n, count(distinct story_key)::int stories, count(image_url)::int imgs from articles where owner_id = $1`, [user!.id]);
  console.log(stats);
  const dup = await query(`select a.title, s.name from articles a join sources s on s.id=a.source_id where a.story_key in (select story_key from articles where owner_id=$1 group by story_key having count(*)>1) order by a.story_key limit 12`, [user!.id]);
  console.log(dup);
  await closeDb();
}
main();
