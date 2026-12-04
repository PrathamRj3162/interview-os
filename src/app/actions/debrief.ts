"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/supabase/server";

const fb = z.object({ id: z.uuid(), accurate: z.enum(["yes", "partly", "no"]), note: z.string().trim().max(500).default("") });

/** "Was this feedback accurate?" — one answer per report (changeable). */
export async function saveReportFeedback(raw: z.input<typeof fb>) {
  const parsed = fb.safeParse(raw);
  if (!parsed.success) return { ok: false };
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false };
  const { data: iv } = await supabase.from("mock_interviews").select("id").eq("id", parsed.data.id).maybeSingle();
  if (!iv) return { ok: false };
  // Users may only update `accurate` and `note` (column grants), so update first and insert when there's no row yet.
  const { data: updated } = await supabase.from("report_feedback").update({ accurate: parsed.data.accurate, note: parsed.data.note }).eq("interview_id", parsed.data.id).eq("user_id", user.id).select("id");
  if (updated?.length) return { ok: true };
  const { error } = await supabase.from("report_feedback").insert({ user_id: user.id, interview_id: parsed.data.id, accurate: parsed.data.accurate, note: parsed.data.note });
  return { ok: !error };
}

const outcome = z.object({
  company: z.string().trim().min(1, "Company").max(60),
  stage: z.enum(["oa", "phone", "technical", "onsite", "hr", "final"]),
  outcome: z.enum(["passed", "rejected", "pending", "offer"]),
  happened_on: z.iso.date(),
  note: z.string().trim().max(500).default(""),
});
const extras = z.object({
  round_kind: z.enum(["dsa", "hld", "lld", "machine_coding", "behavioral", "fundamentals", "ai_assisted", "other"]).optional().catch(undefined),
  self_rating: z.coerce.number().int().min(1).max(4).optional().catch(undefined),
});

/** Logs a real interview result, so practice scores can be compared with what actually happened. */
export async function logOutcome(_: unknown, fd: FormData): Promise<{ ok?: boolean; message?: string }> {
  const parsed = outcome.safeParse({ company: fd.get("company"), stage: fd.get("stage"), outcome: fd.get("outcome"), happened_on: fd.get("happened_on"), note: fd.get("note") ?? "" });
  if (!parsed.success) return { message: "Fill in the company, stage, result and date." };
  const { supabase, user } = await getCurrentUser();
  if (!user) return { message: "Please sign in again." };
  const row = { ...parsed.data, user_id: user.id };
  let { error } = await supabase.from("interview_outcomes").insert({ ...row, ...extras.parse({ round_kind: fd.get("round_kind") || undefined, self_rating: fd.get("self_rating") || undefined }) });
  // Migration 0020 not applied yet: save the result without the two optional fields.
  if (error?.code === "PGRST204" || error?.code === "42703") ({ error } = await supabase.from("interview_outcomes").insert(row));
  if (error) return { message: error.code === "42P01" ? "Outcome logging needs its database migration (0019)." : "Couldn't save. Try again." };
  revalidatePath("/progress");
  return { ok: true, message: "Saved." };
}

export async function deleteOutcome(id: string) {
  const { supabase } = await getCurrentUser();
  await supabase.from("interview_outcomes").delete().eq("id", id);
  revalidatePath("/progress");
}
