import fs from "node:fs";
import path from "node:path";
import type { Db } from "./index";

const MIGRATIONS_DIR = path.join(process.cwd(), "db", "migrations");
const LOCK_KEY = 728_431_901; // arbitrary constant for pg_advisory_xact_lock

export async function runMigrations(db: Db, transaction: <T>(fn: (db: Db) => Promise<T>) => Promise<T>) {
  await db.query(`create table if not exists schema_migrations (version text primary key, applied_at timestamptz not null default now())`);
  await db.query(`alter table schema_migrations enable row level security`);
  const files = fs.readdirSync(MIGRATIONS_DIR).filter((f) => /^\d+_.*\.sql$/.test(f)).sort();
  const applied = new Set((await db.query<{ version: string }>(`select version from schema_migrations`)).map((r) => r.version));
  const pending = files.filter((f) => !applied.has(f));
  if (pending.length === 0) return;
  await transaction(async (t) => {
    await t.query(`select pg_advisory_xact_lock($1)`, [LOCK_KEY]);
    const again = new Set((await t.query<{ version: string }>(`select version from schema_migrations`)).map((r) => r.version));
    for (const f of pending) {
      if (again.has(f)) continue;
      const sqlText = fs.readFileSync(path.join(MIGRATIONS_DIR, f), "utf8");
      await t.query(sqlText);
      await t.query(`insert into schema_migrations(version) values ($1)`, [f]);
    }
  });
}
