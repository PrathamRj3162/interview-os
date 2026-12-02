"use server";

import { z } from "zod";
import { getCurrentUser } from "@/lib/supabase/server";
import { generateObject } from "@/lib/ai";
import { AIUnavailableError } from "@/lib/ai/errors";
import { untrusted } from "@/lib/ai/json";
import { assertQuota, recordUsage, QuotaExceededError } from "@/lib/ai/quota";
import { loadGate } from "@/lib/content/gate";
import { EXPLAIN_BY_ID, LESSON_BY_SLUG, SUBJECTS, lessonMeta, type SubjectId } from "@/lib/learn/lessons";
import { PREDICT_BY_ID, predictMeta, normPredict } from "@/lib/learn/predict";
import { KEY_POINT_SYSTEM, verifyKeyPointClaims, type KeyPointResult } from "@/lib/learn/keypoints";

const input = z.object({ id: z.string().max(120), answer: z.string().trim().max(4000) });
const aiSchema = z.object({ results: z.array(z.object({ index: z.coerce.number().int(), covered: z.array(z.object({ id: z.string().max(60), quote: z.string().max(400) })).catch([]).default([]) })).catch([]).default([]) });

/** "Explain it": key points count only when the AI quotes the answer and the quote is really there. Misses → cards. */
export async function gradeExplain(raw: z.input<typeof input>): Promise<{ ok: boolean; message?: string; result?: KeyPointResult }> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return { ok: false, message: "Write an answer first." };
  const item = EXPLAIN_BY_ID[parsed.data.id];
  const lesson = item && LESSON_BY_SLUG[item.lesson];
  if (!item || !lesson) return { ok: false, message: "Unknown question." };
  const { supabase, user } = await getCurrentUser();
  if (!user) return { ok: false, message: "Please sign in again." };
  if (!(await loadGate()).visible(lessonMeta(lesson))) return { ok: false, message: "This lesson isn't available." };
  const answer = parsed.data.answer;
  let claims: { id: string; quote: string }[] = [];
  if (answer.split(/\s+/).length >= 3) {
    try {
      await assertQuota(supabase, user.id);
      const r = await generateObject(aiSchema, [
        { role: "system", content: KEY_POINT_SYSTEM },
        { role: "user", content: `Q0: ${item.q}\nKEY POINTS:\n${item.keyPoints.map((p) => `- ${p.id}: ${p.point}`).join("\n")}\n${untrusted("answer_0", answer)}` },
      ], { temperature: 0.1, maxTokens: 800 });
      claims = r.data.results.find((x) => x.index === 0)?.covered ?? [];
      await recordUsage(supabase, user.id, "explain_it", r.provider, r.model);
    } catch (e) {
      if (e instanceof QuotaExceededError || e instanceof AIUnavailableError) return { ok: false, message: e.message };
      return { ok: false, message: "Grading failed. Your answer is still on the page — try again." };
    }
  }
  const result = verifyKeyPointClaims(item.keyPoints, answer, claims);
  const topic = SUBJECTS[lesson.subject as SubjectId];
  if (result.missed.length) {
    const { data: existing } = await supabase.from("flashcards").select("back").eq("topic", topic).limit(1000);
    const have = new Set((existing ?? []).map((x) => x.back));
    const cards = result.missed.map((m) => ({ user_id: user.id, front: item.q, back: m.point, topic })).filter((c) => !have.has(c.back));
    if (cards.length) await supabase.from("flashcards").insert(cards);
  }
  if (!result.missed.length) {
    await supabase.from("user_progress").upsert({ user_id: user.id, item_type: "lesson", item_slug: `explain:${item.id}`.slice(0, 80), topic, status: "completed", updated_at: new Date().toISOString() }, { onConflict: "user_id,item_type,item_slug" });
  }
  return { ok: true, result };
}

const predictInput = z.object({ id: z.string().max(40), answer: z.string().max(4000) });

/** Predict the output: compared exactly (trailing spaces ignored) on the server; the expected output stays server-side until you answer. */
export async function checkPredict(raw: z.input<typeof predictInput>): Promise<{ ok: boolean; correct?: boolean; output?: string; why?: string }> {
  const parsed = predictInput.safeParse(raw);
  const item = parsed.success ? PREDICT_BY_ID[parsed.data.id] : undefined;
  if (!parsed.success || !item) return { ok: false };
  const { supabase, user } = await getCurrentUser();
  if (!user || !(await loadGate()).visible(predictMeta(item))) return { ok: false };
  const correct = normPredict(parsed.data.answer) === normPredict(item.output);
  if (correct) await supabase.from("user_progress").upsert({ user_id: user.id, item_type: "lesson", item_slug: `predict:${item.id}`, topic: "Predict the output", status: "completed", updated_at: new Date().toISOString() }, { onConflict: "user_id,item_type,item_slug" });
  return { ok: true, correct, output: item.output, why: item.why };
}
