import { afterEach, describe, expect, it } from "vitest";
import { connectionString } from "@/lib/db";

const original = process.env.DATABASE_URL;
afterEach(() => {
  process.env.DATABASE_URL = original;
});

describe("database URL", () => {
  it("refuses Supabase's transaction pooler (pipelined queries hang there) and names the fix", () => {
    process.env.DATABASE_URL = "postgres://postgres.ref:pw@aws-0-eu-west-1.pooler.supabase.com:6543/postgres";
    expect(() => connectionString()).toThrow(/Session pooler.*5432/);
  });
  it("accepts the session pooler and local databases", () => {
    process.env.DATABASE_URL = "postgres://postgres.ref:pw@aws-0-eu-west-1.pooler.supabase.com:5432/postgres";
    expect(connectionString()).toContain(":5432/");
    process.env.DATABASE_URL = "postgres://postgres:postgres@127.0.0.1:54329/postgres";
    expect(connectionString()).toContain("127.0.0.1");
  });
});
