import postgres from "postgres";
import { runMigrations } from "./migrate";

type Sql = postgres.Sql;

export type Db = {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
};

const g = globalThis as unknown as { __briefSql?: Sql; __briefMigrated?: Promise<void>; __briefSlots?: Slots };

export function connectionString(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. See .env.example.");
  return url;
}

/**
 * At most one statement in flight per connection. postgres.js pipelines extra queries onto busy connections, and Supabase's
 * transaction pooler (the right pooler for serverless: many cheap client connections) can route pipelined messages to
 * different server connections, leaving queries waiting forever (production, 2026-12-16). Capping in-flight work at the pool
 * size means a query always finds a free connection, so nothing is ever pipelined. (The session pooler avoids pipelining
 * problems but allows only 15 clients on the free plan, which paused serverless instances exhaust.)
 */
export class Slots {
  private waiting: (() => void)[] = [];
  private used = 0;
  constructor(readonly size: number) {}
  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.used >= this.size) await new Promise<void>((r) => this.waiting.push(r));
    else this.used++;
    try {
      return await fn();
    } finally {
      const next = this.waiting.shift();
      if (next) next(); // hand the slot over directly
      else this.used--;
    }
  }
  get inFlight() {
    return this.used;
  }
}

const POOL_MAX = Number(process.env.DATABASE_POOL_MAX ?? 3);

/** Upper bound for a single query: a stalled database fails the request quickly instead of hanging until the platform limit. */
const QUERY_TIMEOUT_MS = 20_000;

function withTimeout<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("Database query timed out"), { code: "QUERY_TIMEOUT" })), QUERY_TIMEOUT_MS);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

function poolSize(url: string): number {
  return /@(127\.0\.0\.1|localhost)[:/]/.test(url) ? 1 : POOL_MAX;
}

function getSql(): Sql {
  if (!g.__briefSql) {
    const url = connectionString();
    const local = /@(127\.0\.0\.1|localhost)[:/]/.test(url);
    const max = poolSize(url);
    g.__briefSlots = new Slots(max);
    g.__briefSql = postgres(url, {
      // PGlite socket server is single-connection. prepare:false is required by the transaction pooler.
      max,
      prepare: false,
      // Serverless instances are paused between requests; close idle connections quickly and recycle long-lived ones.
      idle_timeout: 5,
      max_lifetime: 60,
      connect_timeout: 10,
      // On each new connection postgres.js normally queries pg_type for array types, and that query can go out together
      // with the first real one (pipelined), which the transaction pooler mishandles. Brief's queries cast arrays
      // explicitly ($1::text[], $2::uuid[]), so the lookup isn't needed.
      fetch_types: false,
      ssl: local || /sslmode=disable/.test(url) ? false : "require",
      onnotice: () => {},
    });
  }
  return g.__briefSql;
}

function slots(): Slots {
  getSql();
  // Also covers a pool created by an older module version (dev hot reload keeps globalThis).
  return (g.__briefSlots ??= new Slots(poolSize(connectionString())));
}

/** Each top-level query and each whole transaction holds one slot; statements inside a transaction run on its connection. */
function pooled(sql: Sql): { db: Db; transaction: <T>(fn: (db: Db) => Promise<T>) => Promise<T> } {
  const inner = wrap(sql);
  return {
    db: { query: (text, params) => slots().run(() => inner.query(text, params)) },
    transaction: <T>(fn: (db: Db) => Promise<T>) => slots().run(() => sql.begin((t) => fn(wrap(t))) as unknown as Promise<T>),
  };
}

function wrap(sql: Sql | postgres.TransactionSql): Db {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const rows = await withTimeout(sql.unsafe(text, params as postgres.ParameterOrJSON<never>[]));
      return rows as unknown as T[];
    },
  };
}

async function ready(): Promise<Sql> {
  const sql = getSql();
  if (!g.__briefMigrated) {
    const p = pooled(sql);
    g.__briefMigrated = runMigrations(p.db, p.transaction).catch((e) => {
      g.__briefMigrated = undefined;
      throw e;
    });
  }
  await g.__briefMigrated;
  return sql;
}

export async function query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const sql = await ready();
  return pooled(sql).db.query<T>(text, params);
}

/** For tests: statements currently holding a connection (never exceeds the pool size). */
export function inFlight(): number {
  return g.__briefSlots?.inFlight ?? 0;
}

export async function one<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}

export async function tx<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  const sql = await ready();
  return pooled(sql).transaction(fn);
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
  g.__briefSlots = undefined;
}
