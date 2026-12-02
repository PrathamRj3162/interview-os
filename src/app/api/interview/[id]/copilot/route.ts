import { interviewTimedOut, TIME_UP_MESSAGE } from "@/lib/interview/timing";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/supabase/server";
import { loadInterview } from "@/lib/interview/server";
import { loadEvents, logEvent } from "@/lib/dsa/server";
import { SOLUTIONS } from "@/lib/dsa/solutions";
import { copilotReply } from "@/lib/dsa/copilot";

const body = z.object({ message: z.string().trim().min(1).max(4000) });

/** DSA-with-copilot round: the copilot answers (sometimes with a planted flaw); every reply is logged with its flaw id. */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const iv = await loadInterview(supabase, id);
  const f = iv?.format as { type?: string; slug?: string; seed?: number } | null | undefined;
  if (!iv || iv.kind !== "dsa_ai" || f?.type !== "dsa_ai" || !f.slug) return NextResponse.json({ error: "No copilot in this round." }, { status: 404 });
  if (iv.status !== "in_progress") return NextResponse.json({ error: "This interview has ended." }, { status: 409 });
  if (interviewTimedOut(iv)) return NextResponse.json({ error: TIME_UP_MESSAGE, timeUp: true }, { status: 409 });
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Write a question first." }, { status: 400 });
  const events = await loadEvents(supabase, id);
  const codeSoFar = events.filter((e) => e.type === "assistant_reply" && e.payload.code === true).length;
  const r = copilotReply(f.slug, f.seed ?? 0, parsed.data.message, codeSoFar, SOLUTIONS[f.slug]?.hints ?? []);
  await logEvent(supabase, id, user.id, "assistant_msg", { text: parsed.data.message.slice(0, 1000) });
  await logEvent(supabase, id, user.id, "assistant_reply", { code: Boolean(r.code), flaw: r.flaw?.id ?? null });
  return NextResponse.json({ text: r.text, code: r.code });
}
