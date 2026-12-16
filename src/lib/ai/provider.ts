import { query, one } from "../db";

/**
 * Groq (OpenAI-compatible) provider. Server-only key, hard per-day request/token caps stored in Postgres,
 * strict JSON-schema outputs. No paid fallback: if Groq fails or the budget is spent, callers fall back to extractive output.
 */
const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";

export function aiConfigured(): boolean {
  return !!process.env.GROQ_API_KEY?.trim();
}

export function aiModel(): string {
  return process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b";
}

function limits() {
  return {
    requests: Number(process.env.AI_DAILY_REQUEST_LIMIT ?? 80),
    tokens: Number(process.env.AI_DAILY_TOKEN_LIMIT ?? 150_000),
  };
}

/** Reserve one request against today's budget atomically. Returns false if the budget is exhausted. */
async function reserve(ownerId: string, estTokens: number): Promise<boolean> {
  const l = limits();
  const row = await one<{ requests: number }>(
    `insert into ai_usage(owner_id, day, requests, tokens) values ($1, current_date, 1, $2)
     on conflict (owner_id, day) do update set requests = ai_usage.requests + 1, tokens = ai_usage.tokens + $2
     where ai_usage.requests < $3 and ai_usage.tokens + $2 <= $4
     returning requests`,
    [ownerId, estTokens, l.requests, l.tokens],
  );
  return !!row;
}

async function settle(ownerId: string, estTokens: number, actualTokens: number) {
  await query(`update ai_usage set tokens = greatest(0, tokens - $2 + $3) where owner_id = $1 and day = current_date`, [ownerId, estTokens, actualTokens]);
}

export async function aiUsageToday(ownerId: string) {
  const r = await one<{ requests: number; tokens: number }>(`select requests, tokens from ai_usage where owner_id = $1 and day = current_date`, [ownerId]);
  return { requests: r?.requests ?? 0, tokens: r?.tokens ?? 0, ...{ limits: limits() } };
}

export type AiResult<T> = { ok: true; data: T; model: string } | { ok: false; error: string };

export async function structuredCompletion<T>(
  ownerId: string,
  opts: { system: string; user: string; schemaName: string; schema: object; maxTokens: number; validate: (v: unknown) => T | null },
): Promise<AiResult<T>> {
  if (!aiConfigured()) return { ok: false, error: "AI not configured" };
  const est = Math.ceil((opts.system.length + opts.user.length) / 3.5) + opts.maxTokens;
  if (est > 7_500) return { ok: false, error: "Request too large for the free-tier token-per-minute limit" };
  if (!(await reserve(ownerId, est))) return { ok: false, error: "Daily AI budget reached" };
  const model = aiModel();
  const send = () =>
    fetch(ENDPOINT, {
      method: "POST",
      signal: AbortSignal.timeout(45_000),
      headers: { authorization: `Bearer ${process.env.GROQ_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_completion_tokens: opts.maxTokens,
        // gpt-oss models reason before answering and that counts against max_completion_tokens; with the default effort the
        // budget can be spent before any JSON is written (Groq then reports json_validate_failed). These tasks need little reasoning.
        ...(/gpt-oss/.test(model) ? { reasoning_effort: "low" } : {}),
        messages: [
          { role: "system", content: opts.system },
          { role: "user", content: opts.user },
        ],
        response_format: { type: "json_schema", json_schema: { name: opts.schemaName, strict: true, schema: opts.schema } },
      }),
    });
  try {
    let res = await send();
    // Free tier tokens-per-minute limit: wait once if the provider says it is a short wait, otherwise give up.
    const wait = Number(res.headers.get("retry-after"));
    if (res.status === 429 && Number.isFinite(wait) && wait > 0 && wait <= 30) {
      await new Promise((r) => setTimeout(r, wait * 1000));
      res = await send();
    } else if (res.status === 400) {
      // Groq rejects an occasional malformed structured answer (json_validate_failed); a fresh sample usually passes.
      const body = await res.clone().text().catch(() => "");
      if (/json_validate_failed|does not match the expected schema/.test(body)) res = await send();
    }
    if (!res.ok) {
      await settle(ownerId, est, 0);
      // Provider error bodies are short JSON messages (no secrets); keep the gist for logs and the UI note.
      const detail = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 300);
      const retry = res.headers.get("retry-after");
      return { ok: false, error: `AI provider HTTP ${res.status}${retry ? ` (retry after ${retry}s)` : ""}${detail ? `: ${detail}` : ""}` };
    }
    const body = (await res.json()) as { choices?: { message?: { content?: string } }[]; usage?: { total_tokens?: number } };
    await settle(ownerId, est, body.usage?.total_tokens ?? est);
    const content = body.choices?.[0]?.message?.content;
    if (!content) return { ok: false, error: "Empty AI response" };
    let parsed: unknown;
    try {
      parsed = JSON.parse(content);
    } catch {
      return { ok: false, error: "AI returned invalid JSON" };
    }
    const data = opts.validate(parsed);
    if (!data) return { ok: false, error: `AI output failed validation: ${content.slice(0, 200)}` };
    return { ok: true, data, model };
  } catch (e) {
    await settle(ownerId, est, 0).catch(() => {});
    return { ok: false, error: (e as Error).name === "TimeoutError" ? "AI request timed out" : "AI request failed" };
  }
}

/** Articles are untrusted: strip control chars and anything that looks like markup before placing them in prompts. */
export function promptSafe(s: string, max: number): string {
  return s.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/[<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max);
}
