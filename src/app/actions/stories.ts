"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient, getCurrentUser, requireUser } from "@/lib/supabase/server";
import { generateObject } from "@/lib/ai";
import { AIUnavailableError } from "@/lib/ai/errors";
import { untrusted } from "@/lib/ai/json";
import { assertQuota, recordUsage, QuotaExceededError } from "@/lib/ai/quota";
import { KEY_POINT_SYSTEM, verifyKeyPointClaims, type KeyPointResult } from "@/lib/learn/keypoints";
import { storyText, themesFor, type StoryMapping } from "@/lib/behavioral/themes";
import { retellFacts, retellKeyPoints, type RetellFacts } from "@/lib/behavioral/retell";
import { fieldErrorsFrom, type ActionState } from "./types";

const storySchema = z.object({
  id: z.uuid().nullable(),
  title: z.string().trim().min(1, "Give the story a short title").max(120),
  situation: z.string().trim().min(10, "Describe the situation in a sentence or two").max(2000),
  task: z.string().trim().min(5, "What were you responsible for?").max(2000),
  action: z.string().trim().min(20, "Describe what you did, step by step").max(4000),
  result: z.string().trim().min(5, "What happened in the end?").max(2000),
  metrics: z.string().trim().max(500).default(""),
});

export async function saveStory(_: ActionState, fd: FormData): Promise<ActionState> {
  const { supabase, user } = await requireUser();
  const parsed = storySchema.safeParse({
    id: fd.get("id") || null, title: fd.get("title"), situation: fd.get("situation"), task: fd.get("task"),
    action: fd.get("action"), result: fd.get("result"), metrics: fd.get("metrics") ?? "",
  });
  if (!parsed.success) return { fieldErrors: fieldErrorsFrom(parsed.error.issues), message: "Please fill in the highlighted parts." };
  const { id, ...fields } = parsed.data;
  if (id) {
    const { error } = await supabase.from("stories").update({ ...fields, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
    if (error) return { message: "Couldn't save the story. Try again." };
    revalidatePath(`/stories/${id}`);
    return { ok: true, message: "Saved. Map it again to refresh its themes." };
  }
  const { count } = await supabase.from("stories").select("id", { count: "exact", head: true }).eq("user_id", user.id);
  if ((count ?? 0) >= 30) return { message: "You can keep up to 30 stories." };
  const { data, error } = await supabase.from("stories").insert({ ...fields, user_id: user.id }).select("id").single();
  if (error || !data) return { message: error?.code === "42P01" ? "The story bank needs its database migration (0016)." : "Couldn't save the story. Try again." };
  redirect(`/stories/${data.id}`);
}

export async function deleteStory(id: string) {
  const { supabase, user } = await requireUser();
  await supabase.from("stories").delete().eq("id", id).eq("user_id", user.id);
  redirect("/stories");
}

const aiSchema = z.object({ results: z.array(z.object({ index: z.coerce.number().int(), covered: z.array(z.object({ id: z.string().max(60), quote: z.string().max(400) })).catch([]).default([]) })).catch([]).default([]) });

async function grade(supabase: Awaited<ReturnType<typeof getCurrentUser>>["supabase"], userId: string, feature: string, question: string, keyPoints: { id: string; point: string }[], answer: string) {
  await assertQuota(supabase, userId);
  const r = await generateObject(aiSchema, [
    { role: "system", content: KEY_POINT_SYSTEM },
    { role: "user", content: `Q0: ${question}\nKEY POINTS:\n${keyPoints.map((p) => `- ${p.id}: ${p.point}`).join("\n")}\n${untrusted("answer_0", answer)}` },
  ], { temperature: 0.1, maxTokens: 1500 });
  await recordUsage(supabase, userId, feature, r.provider, r.model);
  return verifyKeyPointClaims(keyPoints, answer, r.data.results.find((x) => x.index === 0)?.covered ?? []);
}

/**
 * Maps a story to Leadership Principles, Googleyness themes and target-company values. A theme counts only when
 * the AI quotes the story and the quote is really in it (checked in code).
 */
export async function mapStory(id: string): Promise<{ ok: boolean; message?: string; mapping?: StoryMapping }> {
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const [{ data: story }, { data: prof }] = await Promise.all([
    supabase.from("stories").select("id, title, situation, task, action, result, metrics").eq("id", id).eq("user_id", user.id).maybeSingle(),
    supabase.from("profiles").select("target_companies").eq("id", user.id).maybeSingle(),
  ]);
  if (!story) return { ok: false, message: "Story not found." };
  const companies = ((prof?.target_companies ?? []) as string[]).slice(0, 6);
  const themes = themesFor(companies);
  const keyPoints = themes.map((t, i) => ({ id: `t${i + 1}`, point: `${t.label}: ${t.hint}` }));
  let result: KeyPointResult;
  try {
    result = await grade(supabase, user.id, "story_map", "Which of these behavioural themes does this story clearly show? Credit a theme only if the story's own words show it.", keyPoints, storyText(story));
  } catch (e) {
    if (e instanceof QuotaExceededError || e instanceof AIUnavailableError) return { ok: false, message: e.message };
    return { ok: false, message: "Mapping failed. Try again." };
  }
  const byKp = new Map(keyPoints.map((k, i) => [k.id, themes[i]]));
  const mapping: StoryMapping = { themes: result.covered.map((c) => ({ id: byKp.get(c.id)!.id, label: byKp.get(c.id)!.label, quote: c.quote })), dropped: result.dropped, companies };
  // mapping is server-written (no user update grant on the column).
  await createAdminClient().from("stories").update({ mapping, mapped_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id);
  revalidatePath(`/stories/${id}`);
  revalidatePath("/stories");
  return { ok: true, mapping };
}

/** 2-minute retell drill: STAR parts recalled (verified quotes) plus timing, numbers and "I" vs "we" from code. */
export async function gradeRetell(id: string, retell: string, seconds: number): Promise<{ ok: boolean; message?: string; result?: KeyPointResult; facts?: RetellFacts }> {
  const text = String(retell ?? "").slice(0, 6000);
  if (text.trim().split(/\s+/).length < 10) return { ok: false, message: "Retell the story in at least a few sentences." };
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  const { data: story } = await supabase.from("stories").select("title, situation, task, action, result, metrics").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!story) return { ok: false, message: "Story not found." };
  try {
    const result = await grade(supabase, user.id, "story_retell", `Retell of the story "${story.title}". Credit each part only if the retell itself states it.`, retellKeyPoints(story), text);
    return { ok: true, result, facts: retellFacts(story, text, Number(seconds) || 0) };
  } catch (e) {
    if (e instanceof QuotaExceededError || e instanceof AIUnavailableError) return { ok: false, message: e.message };
    return { ok: false, message: "Grading failed. Your retell is still on the page — try again." };
  }
}

/** Starts a bar-raiser round drilling into one story. */
export async function startStoryRound(fd: FormData) {
  const { supabase, user } = await requireUser();
  const id = String(fd.get("story_id") ?? "");
  const kind = fd.get("kind") === "values" ? "values" : "bar_raiser";
  const { data: story } = await supabase.from("stories").select("id").eq("id", id).eq("user_id", user.id).maybeSingle();
  if (!story) redirect("/stories");
  const { data: prof } = await supabase.from("profiles").select("target_companies").eq("id", user.id).maybeSingle();
  const company = kind === "values" ? ((prof?.target_companies ?? []) as string[])[0] ?? "Amazon" : null;
  const { data, error } = await supabase.from("mock_interviews").insert({
    user_id: user.id, kind, persona: kind === "values" ? "behavioral" : "bar_raiser", difficulty: "medium", mode: "mock", input_mode: "text",
    duration_min: 30, story_id: story.id, company,
  }).select("id").single();
  if (error || !data) throw new Error("Couldn't start the round. Try again.");
  redirect(`/interview/${data.id}`);
}
