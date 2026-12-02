import "server-only";
import { loadGate } from "@/lib/content/gate";
import { LESSONS, lessonMeta } from "./index";
import { pickFundamentalsItems } from "./pick";
import type { FundamentalsPrompt } from "@/lib/interview/engine";

/** The bank questions for one CS fundamentals interview (only approved lessons), stable for the whole round. */
export async function fundamentalsPromptFor(iv: { id: string; kind: string; language: string | null }): Promise<FundamentalsPrompt | undefined> {
  if (iv.kind !== "fundamentals") return undefined;
  const gate = await loadGate();
  const items = pickFundamentalsItems(iv.id, LESSONS.filter((l) => gate.visible(lessonMeta(l))), iv.language);
  return items.length ? { items: items.map(({ id, q, keyPoints }) => ({ id, q, keyPoints })) } : undefined;
}
