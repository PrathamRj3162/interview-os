import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/server";
import { getPreset } from "@/lib/oa/presets";
import { loadAttempt as loadOaAttempt, settle as settleOa } from "@/lib/oa/server";
import { buildPlan, overallPct, type PublicSection, type SectionResult } from "@/lib/oa/engine";
import { loadGate } from "@/lib/content/gate";
import { aptitudeMeta } from "@/lib/aptitude/generators";
import { WORK_STYLE_BY_ID, workStyleMeta } from "@/lib/oa/workstyle";
import { prepareRound } from "@/lib/interview/prepare";
import type { InterviewReport } from "@/lib/interview/engine";
import { applyOutcome, decide, interviewOutcome, oaOutcome, planLoop, type Debrief, type LoopRound, type RoundOutcome } from "./engine";
import { getLoopPreset } from "./presets";

/** Database layer for loops. Loops and their round rows are written by the server only. */
export type LoopRow = { id: string; user_id: string; company: string; elimination: boolean; status: "in_progress" | "eliminated" | "completed"; current_round: number; rounds: LoopRound[]; debrief: Debrief | null; started_at: string; completed_at: string | null };

export async function loadLoop(id: string, userId: string): Promise<LoopRow | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createAdminClient().from("loops").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  return (data as LoopRow | null) ?? null;
}

/** Creates the row behind a round (an OA attempt or an interview), tagged with the loop. Returns its id. */
async function createRoundRef(supabase: SupabaseClient, loop: Pick<LoopRow, "id" | "user_id" | "company">, round: LoopRound): Promise<string> {
  const admin = createAdminClient();
  if (round.type === "oa") {
    const preset = getPreset(round.oaPreset)!;
    const gate = await loadGate();
    const { sections, secret } = buildPlan(preset, Math.floor(Math.random() * 2 ** 31), new Date(), { aptitude: (t) => gate.visible(aptitudeMeta(t)), workStyle: (id) => gate.visible(workStyleMeta(WORK_STYLE_BY_ID[id])) });
    const { data, error } = await admin.from("oa_attempts").insert({ user_id: loop.user_id, preset: preset.slug, sections, secret, loop_id: loop.id }).select("id").single();
    if (error || !data) throw new Error("Couldn't create the assessment round.");
    return data.id;
  }
  // The round starts when the candidate opens it (the interview clock starts at creation, so create lazily).
  const row: Record<string, unknown> = { user_id: loop.user_id, kind: round.kind, persona: round.persona, difficulty: round.difficulty, mode: "mock", input_mode: "text", duration_min: round.minutes, company: loop.company, loop_id: loop.id };
  const err = await prepareRound(supabase, loop.user_id, row);
  if (err) throw new Error(err);
  const { data, error } = await admin.from("mock_interviews").insert(row).select("id").single();
  if (error || !data) throw new Error("Couldn't create the interview round.");
  return data.id;
}

export async function startLoop(supabase: SupabaseClient, userId: string, company: string, elimination: boolean): Promise<string> {
  const preset = getLoopPreset(company);
  if (!preset) throw new Error("Unknown company.");
  const rounds = planLoop(preset.rounds);
  const { data, error } = await createAdminClient().from("loops").insert({ user_id: userId, company, elimination, rounds }).select("id").single();
  if (error || !data) throw new Error("Couldn't start the loop.");
  return data.id;
}

/** The candidate opens the current round: create its row on first open, then return where to go. */
export async function openCurrentRound(supabase: SupabaseClient, loop: LoopRow): Promise<string> {
  const r = loop.rounds[loop.current_round];
  if (loop.status !== "in_progress" || !r) return `/loops/${loop.id}`;
  let ref = r.ref;
  if (!ref) {
    ref = await createRoundRef(supabase, loop, r);
    const rounds = loop.rounds.map((x, i) => (i === loop.current_round ? { ...x, ref } : x));
    const { data } = await createAdminClient().from("loops").update({ rounds }).eq("id", loop.id).eq("current_round", loop.current_round).select("id");
    if (!data?.length) { const fresh = await loadLoop(loop.id, loop.user_id); ref = fresh?.rounds[loop.current_round]?.ref ?? ref; }
  }
  return r.type === "oa" ? `/oa/${ref}` : `/interview/${ref}`;
}

async function outcomeOf(r: LoopRound): Promise<RoundOutcome | null> {
  if (!r.ref) return null;
  const admin = createAdminClient();
  if (r.type === "oa") {
    const { data } = await admin.from("oa_attempts").select("user_id, status, sections, results").eq("id", r.ref).maybeSingle();
    if (data?.status === "in_progress") {
      // The OA timer runs on the server: an attempt whose time ran out is auto-submitted here, so the loop moves on.
      const a = await loadOaAttempt(r.ref, data.user_id);
      const row = a ? await settleOa(a.row, a.preset) : null;
      if (row?.status !== "completed") return null;
      return oaOutcome(overallPct(row.sections, row.results));
    }
    if (data?.status !== "completed") return null;
    return oaOutcome(overallPct(data.sections as PublicSection[], data.results as Record<string, SectionResult>));
  }
  const { data } = await admin.from("mock_interviews").select("status, report").eq("id", r.ref).maybeSingle();
  if (!data || !["completed", "abandoned"].includes(data.status)) return null;
  return interviewOutcome((data.report as InterviewReport | null) ?? null);
}

/** Moves the loop on when the current round has finished (idempotent; called whenever the loop page loads). */
export async function advance(loop: LoopRow): Promise<LoopRow> {
  let cur = loop;
  for (let guard = 0; guard < 12 && cur.status === "in_progress"; guard++) {
    const r = cur.rounds[cur.current_round];
    const outcome = r ? await outcomeOf(r) : null;
    if (!outcome) break;
    const step = applyOutcome(cur.rounds, cur.current_round, outcome, cur.elimination);
    let debrief: Debrief | null = null;
    if (step.status !== "in_progress") {
      const refs = step.rounds.filter((x) => x.type === "interview" && x.ref).map((x) => x.ref!);
      const { data: reps } = refs.length ? await createAdminClient().from("mock_interviews").select("id, report").in("id", refs) : { data: [] };
      debrief = decide(step.rounds, step.status, Object.fromEntries((reps ?? []).map((x) => [x.id, x.report as InterviewReport | null])));
    }
    const patch = { rounds: step.rounds, status: step.status, current_round: step.next, ...(debrief ? { debrief, completed_at: new Date().toISOString() } : {}) };
    const { data } = await createAdminClient().from("loops").update(patch).eq("id", cur.id).eq("current_round", cur.current_round).eq("status", "in_progress").select("*").maybeSingle();
    if (!data) { const fresh = await loadLoop(cur.id, cur.user_id); if (!fresh) break; cur = fresh; continue; }
    cur = data as LoopRow;
  }
  return cur;
}
