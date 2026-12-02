import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getCurrentUser, createAdminClient } from "@/lib/supabase/server";
import { judge0Execute } from "@/lib/dsa/judge0";
import { testsFor } from "@/lib/dsa/tests";
import { buildProgram, encodeStdin, makeNonce } from "@/lib/dsa/harness";
import { grade } from "@/lib/dsa/grade";
import { STRESS_BUDGET_MS } from "@/lib/dsa/stress";
import { assertJudgeQuota, JudgeQuotaError } from "@/lib/dsa/server";
import { codeBody } from "@/lib/dsa/route-helpers";
import { loadAttempt, recordCodingResult, settle } from "@/lib/oa/server";
import { deadlineOf, GRACE_MS } from "@/lib/oa/engine";

export const maxDuration = 60;
const bodySchema = codeBody.extend({ mode: z.enum(["run", "submit"]) });

/**
 * OA coding: Run = examples, Submit = examples + hidden tests (partial score = tests passed / total, best kept).
 * Only for a problem of the open coding section, before its deadline. No AI is involved anywhere in an OA.
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const slug = request.nextUrl.searchParams.get("slug") ?? "";
  const { supabase, user } = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const a = await loadAttempt(id, user.id);
  if (!a) return NextResponse.json({ error: "Assessment not found" }, { status: 404 });
  const row = await settle(a.row, a.preset);
  const idx = row.current_section;
  const s = row.sections[idx];
  const dl = deadlineOf(s);
  if (row.status !== "in_progress" || s.kind !== "coding" || !s.problems?.includes(slug) || dl == null || Date.now() > dl + GRACE_MS) {
    return NextResponse.json({ error: "This section has ended." }, { status: 409 });
  }
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const { language, code, mode } = parsed.data;
  try {
    await assertJudgeQuota(supabase, user.id);
  } catch (e) {
    if (e instanceof JudgeQuotaError) return NextResponse.json({ error: e.message }, { status: 429 });
    throw e;
  }
  await createAdminClient().from("oa_attempts").update({ judge_runs: row.judge_runs + 1, last_judge_at: new Date().toISOString() }).eq("id", id);

  const { problem, tests } = testsFor(slug)!;
  const cases = mode === "run" ? tests.filter((t) => !t.hidden) : tests;
  const nonce = makeNonce();
  const exec = await judge0Execute(language, buildProgram(language, problem, code, nonce), encodeStdin(language, problem, cases.map((c) => c.input)));
  const outcome = grade(problem, cases, exec, nonce, "judge0", { stressBudgetMs: STRESS_BUDGET_MS[language] });
  if (exec.status === "unavailable") return NextResponse.json({ error: outcome.message, outcome }, { status: 503 });
  if (mode === "submit") await recordCodingResult(row, idx, slug, language, code, { passed: outcome.passed, total: outcome.total, status: outcome.status });
  return NextResponse.json({ outcome });
}
