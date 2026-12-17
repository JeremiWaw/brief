import { NextResponse } from "next/server";
import { z } from "zod";
import { assertSameOrigin, getSession, rateLimit } from "@/lib/auth/session";
import { aiConfigured } from "@/lib/ai/provider";
import { generateEdition } from "@/lib/edition";
import { getPreferences } from "@/lib/repo";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

const body = z.object({ period: z.enum(["day", "week"]), week: z.enum(["current", "previous"]).optional() });

export async function POST(req: Request) {
  if (!(await assertSameOrigin(req))) return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  const user = await getSession();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (!aiConfigured()) return NextResponse.json({ changed: false }, { headers: { "cache-control": "no-store" } });
  if (!(await rateLimit(`edition:${user.id}`, 30, 10 * 60))) return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  const { language } = await getPreferences(user.id);
  const result = await generateEdition(user.id, new Date(), { ...parsed.data, lang: language });
  return NextResponse.json(result, { headers: { "cache-control": "no-store" } });
}
