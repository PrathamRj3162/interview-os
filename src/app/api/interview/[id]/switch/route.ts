import { interviewTimedOut, TIME_UP_MESSAGE } from "@/lib/interview/timing";
import { NextResponse } from "next/server";
import { getCurrentUser, createAdminClient } from "@/lib/supabase/server";
import { loadInterview } from "@/lib/interview/server";
import { initialWorkspace, logEvent, type Workspace } from "@/lib/dsa/server";
import { getProblem } from "@/lib/dsa/bank";

type PairFormat = { type: "pair"; slugs: [string, string]; index: number; switchedAt: string | null; codes: Record<string, { language: string; code: string }> };

/** Two-problem round: move on to problem 2. The server records when, so the report's time split can't be faked. */
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const iv = await loadInterview(supabase, id);
  if (!iv || iv.kind !== "dsa_pair") return NextResponse.json({ error: "Not a two-problem round" }, { status: 404 });
  if (iv.status !== "in_progress") return NextResponse.json({ error: "This interview has ended." }, { status: 409 });
  if (interviewTimedOut(iv)) return NextResponse.json({ error: TIME_UP_MESSAGE, timeUp: true }, { status: 409 });
  const f = iv.format as PairFormat | null;
  if (!f || f.index !== 0) return NextResponse.json({ ok: true, already: true });
  const next = getProblem(f.slugs[1]);
  if (!next) return NextResponse.json({ error: "Second problem missing" }, { status: 500 });
  const ws = iv.workspace as Workspace | null;
  const language = ws?.language ?? iv.language ?? "python";
  const at = new Date().toISOString();
  const format: PairFormat = { ...f, index: 1, switchedAt: at, codes: { ...f.codes, [f.slugs[0]]: { language, code: (ws?.code ?? "").slice(0, 50000) } } };
  // Only the request that still sees problem 1 may switch (double clicks are harmless).
  const { data } = await createAdminClient().from("mock_interviews")
    .update({ format, problem_slug: next.slug, phase: "intro", workspace: initialWorkspace(next, language) })
    .eq("id", id).eq("user_id", user.id).eq("problem_slug", f.slugs[0]).select("id");
  if (data?.length) await logEvent(supabase, id, user.id, "switch", { from: f.slugs[0], to: next.slug });
  return NextResponse.json({ ok: true });
}
