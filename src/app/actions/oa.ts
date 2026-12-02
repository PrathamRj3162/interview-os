"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient, getCurrentUser, requireUser } from "@/lib/supabase/server";
import { getPreset } from "@/lib/oa/presets";
import { buildPlan } from "@/lib/oa/engine";
import { loadAttempt, saveSectionAnswers, settle, submitSection } from "@/lib/oa/server";
import { generate, GEN_BY_TOPIC, aptitudeMeta } from "@/lib/aptitude/generators";
import { WORK_STYLE_BY_ID, workStyleMeta } from "@/lib/oa/workstyle";
import { loadGate } from "@/lib/content/gate";

export async function startOa(formData: FormData) {
  const { user } = await requireUser();
  const preset = getPreset(String(formData.get("preset") ?? ""));
  if (!preset) redirect("/oa");
  const admin = createAdminClient();
  // One live attempt at a time: settle (or reuse) any attempt still in progress.
  const { data: open } = await admin.from("oa_attempts").select("id").eq("user_id", user.id).eq("status", "in_progress").limit(1).maybeSingle();
  if (open) redirect(`/oa/${open.id}`);
  const gate = await loadGate();
  const { sections, secret } = buildPlan(preset, Math.floor(Math.random() * 2 ** 31), new Date(), {
    aptitude: (t) => gate.visible(aptitudeMeta(t)), workStyle: (id) => gate.visible(workStyleMeta(WORK_STYLE_BY_ID[id])),
  });
  const { data, error } = await admin.from("oa_attempts").insert({ user_id: user.id, preset: preset.slug, sections, secret }).select("id").single();
  if (error || !data) throw new Error("Couldn't start the assessment. Try again.");
  redirect(`/oa/${data.id}`);
}

const mcqSchema = z.record(z.string().regex(/^\d{1,3}$/), z.number().int().min(0).max(3));

async function own(id: string) {
  const { user } = await getCurrentUser();
  if (!user) return null;
  return loadAttempt(id, user.id);
}

export async function saveOaAnswers(id: string, idx: number, mcq: Record<string, number>) {
  const parsed = mcqSchema.safeParse(mcq);
  const a = await own(id);
  if (!a || !parsed.success) return { ok: false };
  const row = await settle(a.row, a.preset);
  return { ok: await saveSectionAnswers(row, idx, { mcq: parsed.data }) };
}

export async function submitOaSection(id: string, idx: number, mcq: Record<string, number> | null, auto: boolean) {
  const a = await own(id);
  if (!a) return { error: "Assessment not found." };
  const parsed = mcq ? mcqSchema.safeParse(mcq) : null;
  const row = await submitSection(a.row, a.preset, idx, parsed?.success ? parsed.data : undefined, auto);
  return { done: row.status === "completed", current: row.current_section };
}

/** Ends the whole assessment now: submits the current section with its saved answers and every later section blank. */
export async function endOa(id: string) {
  const a = await own(id);
  if (!a) redirect("/oa");
  let row = await settle(a.row, a.preset);
  for (let guard = 0; guard < 20 && row.status === "in_progress"; guard++) {
    const next = await submitSection(row, a.preset, row.current_section, undefined, false);
    if (next.status === row.status && next.current_section === row.current_section) break; // lost a race; the page reload shows the truth
    row = next;
  }
  redirect(row.status === "completed" ? `/oa/${id}/result` : "/oa");
}

/** Counts a tab or window switch during the exam. Visible only to the candidate on their own result page. */
export async function noteTabSwitch(id: string) {
  const a = await own(id);
  if (!a || a.row.status !== "in_progress") return;
  await createAdminClient().from("oa_attempts").update({ tab_switches: Math.min(10000, a.row.tab_switches + 1) }).eq("id", id).eq("user_id", a.row.user_id);
}

/** Aptitude practice: the question is regenerated from (topic, seed) on the server and checked there. */
export async function checkAptitude(topic: string, seed: number, choice: number) {
  if (!GEN_BY_TOPIC[topic] || !(await loadGate()).visible(aptitudeMeta(topic)) || !Number.isInteger(seed) || seed < 1 || seed > 2 ** 31) return { error: "Unknown question." };
  const q = generate(topic, seed);
  return { correct: choice === q.answer, answer: q.answer, solution: q.solution };
}

/** Work-style practice: options are shown in the order `perm`; returns the strongest option and why. */
export async function checkWorkStyle(id: string, perm: number[], choice: number) {
  const w = WORK_STYLE_BY_ID[id];
  if (!w || perm.length !== 4 || new Set(perm).size !== 4 || perm.some((p) => !Number.isInteger(p) || p < 0 || p > 3)) return { error: "Unknown scenario." };
  const best = perm.indexOf(w.best);
  return { correct: choice === best, best, lp: w.lp, why: w.why };
}
