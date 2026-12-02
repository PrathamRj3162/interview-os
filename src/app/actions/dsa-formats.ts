"use server";

import { interviewTimedOut, TIME_UP_MESSAGE } from "@/lib/interview/timing";
import { getCurrentUser } from "@/lib/supabase/server";
import { loadInterview } from "@/lib/interview/server";
import { getProblem } from "@/lib/dsa/bank";
import { scoreTests, type TestLineResult } from "@/lib/dsa/test-writing";

/**
 * Write-the-tests round: saves the candidate's tests and checks them against our reference. During the round only
 * validity and the number of planted bugs caught are shown; which bugs (and why) appear in the report.
 */
export async function checkTests(id: string, text: string): Promise<{ ok: boolean; message?: string; lines?: TestLineResult[]; valid?: number; caught?: number; total?: number }> {
  const tests = String(text ?? "").slice(0, 60_000);
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const iv = await loadInterview(supabase, id);
  const f = iv?.format as { type?: string; slug?: string } | null | undefined;
  if (!iv || iv.kind !== "test_writing" || f?.type !== "test_writing" || !f.slug) return { ok: false, message: "Not a write-the-tests round." };
  if (iv.status !== "in_progress") return { ok: false, message: "This interview has ended." };
  if (interviewTimedOut(iv)) return { ok: false, message: TIME_UP_MESSAGE };
  const problem = getProblem(f.slug);
  if (!problem) return { ok: false, message: "Problem missing." };
  await supabase.from("mock_interviews").update({ workspace: { tests } }).eq("id", id).eq("user_id", user.id);
  const r = scoreTests(problem, tests);
  return { ok: true, lines: r.lines, valid: r.valid, caught: r.caught, total: r.total };
}
