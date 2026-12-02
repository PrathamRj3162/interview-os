"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser, requireUser } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/server";
import { finalize, loadAttempt, logEvents, saveFiles, settle, startAttempt } from "@/lib/ai-round/server";
import { getPack, gradeOnJudge0, sanitiseFiles } from "@/lib/ai-round/grade";
import { STACKS } from "@/lib/ai-round/types";

export async function startAiRound(fd: FormData) {
  const { user } = await requireUser();
  const mode = fd.get("mode") === "off" ? "off" : "hint";
  const r = await startAttempt(user.id, String(fd.get("pack") ?? ""), mode);
  if (r.error || !r.id) redirect(`/ai-round?error=${encodeURIComponent(r.error ?? "Couldn't start.")}`);
  redirect(`/ai-round/${r.id}`);
}

async function own(id: string) {
  const { user } = await getCurrentUser();
  return user ? loadAttempt(id, user.id) : null;
}

export async function saveAiFiles(id: string, files: Record<string, string>, version: number) {
  const a = await own(id);
  if (!a) return { ok: false as const };
  const clean = sanitiseFiles(files);
  if (!clean.ok) return { ok: false as const, error: clean.error };
  return saveFiles(await settle(a), clean.files, Number(version) || 0);
}

const eventSchema = z.array(z.object({
  type: z.enum(["run", "run_all", "open_file", "edit", "paste", "test_modified", "tab_blur"]),
  payload: z.record(z.string(), z.unknown()).default({}),
})).max(20);

/** Editor telemetry for the rule-based process score (the assistant's own events are written by its route). */
export async function logAiEvents(id: string, events: unknown) {
  const a = await own(id);
  const parsed = eventSchema.safeParse(events);
  if (!a || !parsed.success || a.status !== "in_progress") return;
  await logEvents(a, parsed.data.map((e) => ({ type: e.type, payload: JSON.stringify(e.payload).length <= 20000 ? e.payload : { truncated: true, keys: Object.keys(e.payload).slice(0, 20) } })));
}

/** Final submit: saves the files (if still open) and grades once on the judge; returns where to go. */
export async function submitAiRound(id: string, files: Record<string, string> | null, version: number) {
  const a = await own(id);
  if (!a) return { error: "Round not found." };
  let cur = await settle(a);
  if (cur.status === "in_progress" && files) {
    const clean = sanitiseFiles(files);
    if (clean.ok) { const s = await saveFiles(cur, clean.files, version); if (s.ok) cur = (await loadAttempt(id, a.user_id)) ?? cur; }
  }
  if (cur.status === "in_progress") cur = await finalize(cur, false);
  return cur.status === "completed" ? { done: true } : { done: false, message: cur.result?.message ?? "Grading didn't finish. Your work is saved — try Submit again." };
}

const SERVER_RUN_LIMIT = { perAttempt: 60, gapMs: 8000 };
/**
 * "Run visible tests" for Node and Java packs (they can't run in the browser): the free judge runs your code with the
 * ORIGINAL visible tests only (hidden tests are never sent, so nothing about them comes back). Rate-limited per round;
 * the run is logged on the server, so the process score doesn't depend on the browser.
 */
export async function runAiVisible(id: string, files: Record<string, string>): Promise<{ status: "ok" | "unavailable"; results: Record<string, boolean>; output: string }> {
  const a = await own(id);
  if (!a || a.status !== "in_progress") return { status: "unavailable", results: {}, output: "This round is closed." };
  const pack = getPack(a.pack_slug);
  if (!pack || STACKS[pack.meta.stack].runsIn !== "server") return { status: "unavailable", results: {}, output: "This round runs its tests in your browser." };
  const clean = sanitiseFiles(files);
  if (!clean.ok) return { status: "unavailable", results: {}, output: clean.error };
  const { data: runs } = await createAdminClient().from("ai_round_events").select("created_at").eq("attempt_id", a.id).eq("type", "run_all").eq("payload->>server", "true").order("created_at", { ascending: false }).limit(SERVER_RUN_LIMIT.perAttempt);
  if ((runs?.length ?? 0) >= SERVER_RUN_LIMIT.perAttempt) return { status: "unavailable", results: {}, output: `You've used all ${SERVER_RUN_LIMIT.perAttempt} test runs for this round. Submit when you're ready.` };
  const last = runs?.[0] ? new Date(runs[0].created_at as string).getTime() : 0;
  if (Date.now() - last < SERVER_RUN_LIMIT.gapMs) return { status: "unavailable", results: {}, output: "One run every 8 seconds — the code judge is a shared free service. Try again in a moment." };
  const g = await gradeOnJudge0(a.pack_slug, clean.files, { hidden: false });
  if (g.status !== "ok") return { status: "unavailable", results: {}, output: g.message };
  const results = Object.fromEntries(pack.tests.visible.map((t) => [t, g.perTest[t] === true]));
  await logEvents(a, [{ type: "run_all", payload: { server: true, passed: g.visible.passed, total: g.visible.total, failing: g.visible.failing } }]);
  const problem = g.problem ? `${g.problem.kind === "compile" ? "Compile error" : g.problem.kind === "killed" ? "Stopped" : "The test process crashed"}:\n${g.problem.message.replace(/\/box\//g, "")}` : "";
  return { status: "ok", results, output: [problem, `${g.visible.passed} of ${g.visible.total} visible tests passing${g.timeS != null ? ` · ${g.timeS}s on the judge` : ""}`].filter(Boolean).join("\n\n") };
}
