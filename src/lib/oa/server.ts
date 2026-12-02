import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { dayKey } from "@/lib/progress/xp";
import { getPreset, type OaPreset } from "./presets";
import { deadlineOf, gradeCoding, gradeMcq, GRACE_MS, mcqItems, weakAreas, type Answers, type PublicSection, type Secret, type SectionResult } from "./engine";

/** Database layer for assessments. All writes use the service role after an ownership check. */
export type AttemptRow = {
  id: string; user_id: string; preset: string; status: "in_progress" | "completed"; current_section: number;
  sections: PublicSection[]; answers: Answers; results: Record<string, SectionResult>; secret: Secret;
  tab_switches: number; judge_runs: number; loop_id?: string | null; last_judge_at: string | null; started_at: string; completed_at: string | null;
};

export async function loadAttempt(id: string, userId: string): Promise<{ row: AttemptRow; preset: OaPreset } | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createAdminClient().from("oa_attempts").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  const row = data as AttemptRow | null;
  const preset = row ? getPreset(row.preset) : null;
  return row && preset ? { row, preset } : null;
}

/** Grades section `idx` and moves on. `at` is when the submission counts from (the deadline for timeouts). */
async function finalizeSection(row: AttemptRow, preset: OaPreset, idx: number, at: number, auto: boolean, answers: Answers): Promise<AttemptRow | null> {
  const s = row.sections[idx];
  const result: SectionResult = s.kind === "coding"
    ? gradeCoding(s, answers[s.id]?.coding, at, auto)
    : gradeMcq(s, mcqItems(preset, s.id, row.secret), answers[s.id]?.mcq, at, auto);
  const sections = row.sections.map((x, i) => (i === idx ? { ...x, submittedAt: new Date(at).toISOString(), auto } : i === idx + 1 ? { ...x, startedAt: new Date(at).toISOString() } : x));
  const results = { ...row.results, [s.id]: result };
  const last = idx === row.sections.length - 1;
  const patch = { sections, results, answers, current_section: last ? idx : idx + 1, ...(last ? { status: "completed", completed_at: new Date(at).toISOString() } : {}) };
  // Optimistic: only the request that still sees this section as current may finalize it.
  const { data } = await createAdminClient().from("oa_attempts").update(patch).eq("id", row.id).eq("current_section", idx).eq("status", "in_progress").select("*").maybeSingle();
  if (!data) return null;
  const next = data as AttemptRow;
  if (last) await addWeakTopicTasks(next);
  return next;
}

/** Auto-submits every section whose time ran out (with the answers saved so far). Idempotent. */
export async function settle(row: AttemptRow, preset: OaPreset, now = Date.now()): Promise<AttemptRow> {
  let cur = row;
  for (let guard = 0; guard < 20 && cur.status === "in_progress"; guard++) {
    const s = cur.sections[cur.current_section];
    const dl = deadlineOf(s);
    if (dl == null || now < dl + GRACE_MS) break;
    const next = await finalizeSection(cur, preset, cur.current_section, dl, true, cur.answers);
    if (!next) { const fresh = await loadAttempt(cur.id, cur.user_id); if (!fresh) break; cur = fresh.row; continue; }
    cur = next;
  }
  return cur;
}

/** Manual submit of the current section (or auto-submit sent by the client when its timer hits zero). */
export async function submitSection(row: AttemptRow, preset: OaPreset, idx: number, mcq: Record<string, number> | undefined, auto: boolean): Promise<AttemptRow> {
  const settled = await settle(row, preset);
  if (settled.status !== "in_progress" || settled.current_section !== idx) return settled; // already timed out or done
  const s = settled.sections[idx];
  const answers = mcq && s.kind !== "coding" ? { ...settled.answers, [s.id]: { ...settled.answers[s.id], mcq: cleanMcq(mcq, s.count) } } : settled.answers;
  const dl = deadlineOf(s) ?? Date.now();
  return (await finalizeSection(settled, preset, idx, Math.min(Date.now(), dl), auto, answers)) ?? settled;
}

export function cleanMcq(mcq: Record<string, number>, count: number): Record<string, number> {
  return Object.fromEntries(Object.entries(mcq).filter(([k, v]) => /^\d+$/.test(k) && Number(k) < count && Number.isInteger(v) && v >= 0 && v < 4));
}

/** Saves answers for the current section while it's open. Returns false when the section is closed. */
export async function saveSectionAnswers(row: AttemptRow, idx: number, patch: { mcq?: Record<string, number>; code?: { slug: string; language: string; code: string } }): Promise<boolean> {
  const s = row.sections[idx];
  const dl = deadlineOf(s);
  if (row.status !== "in_progress" || row.current_section !== idx || dl == null || Date.now() > dl + GRACE_MS) return false;
  const prev = row.answers[s.id] ?? {};
  const next = patch.mcq ? { ...prev, mcq: cleanMcq(patch.mcq, s.count) } : patch.code && s.problems?.includes(patch.code.slug)
    ? { ...prev, coding: { ...prev.coding, [patch.code.slug]: { ...prev.coding?.[patch.code.slug], language: patch.code.language, code: patch.code.code } } }
    : prev;
  const { error } = await createAdminClient().from("oa_attempts").update({ answers: { ...row.answers, [s.id]: next } }).eq("id", row.id).eq("current_section", idx).eq("status", "in_progress");
  return !error;
}

/** Records a hidden-test submission result for a coding problem (keeps the best). */
export async function recordCodingResult(row: AttemptRow, idx: number, slug: string, language: string, code: string, best: { passed: number; total: number; status: string }) {
  const s = row.sections[idx];
  const prev = row.answers[s.id]?.coding?.[slug];
  const keep = prev?.best && prev.best.passed > best.passed ? prev.best : best;
  const answers = { ...row.answers, [s.id]: { ...row.answers[s.id], coding: { ...row.answers[s.id]?.coding, [slug]: { language, code, best: keep } } } };
  await createAdminClient().from("oa_attempts").update({ answers }).eq("id", row.id).eq("current_section", idx).eq("status", "in_progress");
  return keep;
}

async function addWeakTopicTasks(row: AttemptRow) {
  const weak = weakAreas(row.sections, row.results);
  if (!weak.length) return;
  const admin = createAdminClient();
  let { data: plan } = await admin.from("study_plans").select("id").eq("user_id", row.user_id).eq("is_active", true).limit(1).maybeSingle();
  if (!plan) plan = (await admin.from("study_plans").insert({ user_id: row.user_id, inputs: { source: "assessment", attempt_id: row.id } }).select("id").single()).data;
  if (!plan) return;
  const presetName = getPreset(row.preset)?.name ?? "assessment";
  await admin.from("study_tasks").insert(weak.map((w, i) => ({
    source: "assessment", plan_id: plan!.id, user_id: row.user_id, kind: w.kind,
    due_date: dayKey(new Date(Date.now() + (i + 1) * 86_400_000)),
    title: `Practise ${w.label}`.slice(0, 300), reason: `From your ${presetName}: ${w.why}`.slice(0, 500), link: w.link, minutes: 30,
  })));
}
