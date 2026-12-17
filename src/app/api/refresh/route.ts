import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, getSession, rateLimit } from "@/lib/auth/session";
import { refreshStep } from "@/lib/ingest/refresh";
import { syncCatalog } from "@/lib/seed";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({ trigger: z.enum(["open", "manual"]) });

export async function POST(req: Request) {
  if (!(await assertSameOrigin(req))) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!(await rateLimit(`refresh:${user.id}`, 40, 10 * 60))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  await syncCatalog(user.id);
  const result = await refreshStep(user.id, parsed.data.trigger);
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
