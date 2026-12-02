"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser, requireUser } from "@/lib/supabase/server";
import { finalize, loadAttempt, logEvents, saveFiles, settle, startAttempt } from "@/lib/ai-round/server";
import { sanitiseFiles } from "@/lib/ai-round/grade";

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
  await logEvents(a, parsed.data.map((e) => ({ type: e.type, payload: JSON.parse(JSON.stringify(e.payload).slice(0, 20000) || "{}") })));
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
