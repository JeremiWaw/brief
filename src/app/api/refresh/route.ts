import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, getSession, rateLimit } from "@/lib/auth/session";
import { refreshStep } from "@/lib/ingest/refresh";
import { syncCatalog } from "@/lib/seed";

export const dynamic = "force-dynamic";
// Each step handles at most 8 sources with ~12s timeouts; well under Vercel Hobby's 300s cap.
export const maxDuration = 60;

const body = z.object({ trigger: z.enum(["open", "manual"]) });

export async function POST(req: Request) {
  if (!(await assertSameOrigin(req))) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await rateLimit(`refresh:${user.id}`, 40, 10 * 60))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await syncCatalog(user.id); // new catalog sources (e.g. new categories) arrive once, before they are fetched
  const result = await refreshStep(user.id, parsed.data.trigger);
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
