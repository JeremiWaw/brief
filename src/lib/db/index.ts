import postgres from "postgres";
import { runMigrations } from "./migrate";

type Sql = postgres.Sql;

export type Db = {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
};

const g = globalThis as unknown as { __briefSql?: Sql; __briefMigrated?: Promise<void> };

function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  return url;
}

function getSql(): Sql {
  if (!g.__briefSql) {
    const url = connectionString();
    const local = /@(127\.0\.0\.1|localhost)[:/]/.test(url);
    g.__briefSql = postgres(url, {
      // PGlite socket server is single-connection; Supabase pooler (transaction mode) needs prepare:false.
      max: local ? 1 : Number(process.env.DATABASE_POOL_MAX ?? 3),
      prepare: false,
      idle_timeout: 20,
      connect_timeout: 10,
      ssl: local || /sslmode=disable/.test(url) ? false : "require",
      onnotice: () => {},
    });
  }
  return g.__briefSql;
}

function wrap(sql: Sql | postgres.TransactionSql): Db {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const rows = await sql.unsafe(text, params as postgres.ParameterOrJSON<never>[]);
      return rows as unknown as T[];
    },
  };
}

async function ready(): Promise<Sql> {
  const sql = getSql();
  if (!g.__briefMigrated) {
    g.__briefMigrated = runMigrations(wrap(sql), (fn) => sql.begin((tx) => fn(wrap(tx)))).catch((e) => {
      g.__briefMigrated = undefined;
      throw e;
    });
  }
  await g.__briefMigrated;
  return sql;
}

export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const sql = await ready();
  return wrap(sql).query<T>(text, params);
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const sql = await ready();
  return sql.begin((t) => fn(wrap(t))) as Promise<T>;
}

/** jsonb may arrive as a string depending on driver/server; normalize. */
export function json<T>(v: unknown, fallback: T): T {
  if (v == null) return fallback;
  if (typeof v === "string") {
    try {
      return JSON.parse(v) as T;
    } catch {
      return fallback;
    }
  }
  return v as T;
}

export async function closeDb() {
  await g.__briefSql?.end({ timeout: 5 });
  g.__briefSql = undefined;
  g.__briefMigrated = undefined;
}
