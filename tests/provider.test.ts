import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/db", () => ({
  one: vi.fn(async () => ({ requests: 1 })),
  query: vi.fn(async () => []),
}));

import { structuredCompletion } from "@/lib/ai/provider";

const ok = () => new Response(JSON.stringify({ choices: [{ message: { content: '{"x":1}' } }], usage: { total_tokens: 10 } }));
const limited = (retryAfter: string) => new Response("rate limited", { status: 429, headers: { "retry-after": retryAfter } });

const call = () =>
  structuredCompletion("owner", { system: "s", user: "u", schemaName: "t", schema: {}, maxTokens: 10, validate: (v) => v as { x: number } });

describe("structuredCompletion on 429", () => {
  beforeEach(() => {
    process.env.GROQ_API_KEY = "test-key-not-real";
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("waits once when retry-after is at most 40 seconds", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(limited("40")).mockResolvedValueOnce(ok());
    vi.stubGlobal("fetch", fetch);
    const result = call();
    await vi.advanceTimersByTimeAsync(40_000);
    expect(await result).toEqual({ ok: true, data: { x: 1 }, model: expect.any(String) });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("gives up with the rate-limit wording when the wait is longer", async () => {
    const fetch = vi.fn().mockResolvedValue(limited("41"));
    vi.stubGlobal("fetch", fetch);
    const result = await call();
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error).toMatch(/^AI provider HTTP 429 \(retry after 41s\)/);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
