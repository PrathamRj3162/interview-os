import { COMPANY_BY_NAME } from "@/lib/interview/companies";

/**
 * Behavioural themes a story can show: Amazon's 16 publicly listed Leadership Principles, the themes Google
 * publicly describes for "Googleyness", and each company's public values (from the company style map). The short
 * descriptions are our own paraphrases, used as "key points" when the AI maps a story (credit needs a verified quote).
 */
export type Theme = { id: string; group: "lp" | "googleyness" | "values"; label: string; hint: string; company?: string };

export const LPS = [
  "Customer Obsession", "Ownership", "Invent and Simplify", "Are Right, A Lot", "Learn and Be Curious",
  "Hire and Develop the Best", "Insist on the Highest Standards", "Think Big", "Bias for Action", "Frugality",
  "Earn Trust", "Dive Deep", "Have Backbone; Disagree and Commit", "Deliver Results",
  "Strive to be Earth's Best Employer", "Success and Scale Bring Broad Responsibility",
] as const;

const LP_HINTS: Record<(typeof LPS)[number], string> = {
  "Customer Obsession": "started from a customer's or user's need and acted on it",
  "Ownership": "took responsibility beyond their own task, including for problems",
  "Invent and Simplify": "found a simpler or new way to do something",
  "Are Right, A Lot": "made a sound judgement call with incomplete information, or changed their mind on evidence",
  "Learn and Be Curious": "learned something new to get the job done",
  "Hire and Develop the Best": "helped someone else grow, mentored, or raised a hiring bar",
  "Insist on the Highest Standards": "refused to accept poor quality and raised the bar",
  "Think Big": "proposed or pursued a bolder, larger outcome",
  "Bias for Action": "acted quickly on a reversible decision instead of waiting",
  "Frugality": "achieved the result with fewer resources",
  "Earn Trust": "was candid, admitted a mistake, or listened and rebuilt trust",
  "Dive Deep": "dug into data or details to find the real cause",
  "Have Backbone; Disagree and Commit": "disagreed respectfully, then committed to the decision",
  "Deliver Results": "delivered a concrete result despite obstacles",
  "Strive to be Earth's Best Employer": "made the team's environment better or more inclusive",
  "Success and Scale Bring Broad Responsibility": "considered wider impact on users, society or the environment",
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const LP_THEMES: Theme[] = LPS.map((lp) => ({ id: `lp-${slug(lp)}`, group: "lp", label: lp, hint: LP_HINTS[lp] }));

export const GOOGLEYNESS_THEMES: Theme[] = [
  ["Thriving in ambiguity", "made progress when goals or information were unclear"],
  ["Valuing feedback", "asked for or acted on feedback"],
  ["Challenging the status quo", "questioned how things were done and improved them"],
  ["Putting the user first", "made a decision based on what was best for users"],
  ["Doing the right thing", "acted ethically when it was hard"],
  ["Caring about the team", "supported teammates or collaborated across teams"],
].map(([label, hint]) => ({ id: `g-${slug(label)}`, group: "googleyness" as const, label, hint }));

export function companyValueThemes(company: string): Theme[] {
  const c = COMPANY_BY_NAME[company];
  return c ? c.values.map((v) => ({ id: `v-${slug(company)}-${slug(v)}`, group: "values" as const, label: v, hint: `showed "${v}" in action`, company })) : [];
}

/** Every theme a story is mapped against: LPs, Googleyness, and the values of the user's target companies. */
export function themesFor(companies: string[]): Theme[] {
  return [...LP_THEMES, ...GOOGLEYNESS_THEMES, ...[...new Set(companies)].flatMap(companyValueThemes)];
}

export type StoryLike = { title: string; situation: string; task: string; action: string; result: string; metrics: string };
export const storyText = (s: StoryLike) =>
  [`Situation: ${s.situation}`, `Task: ${s.task}`, `Action: ${s.action}`, `Result: ${s.result}`, s.metrics ? `Metrics: ${s.metrics}` : ""].filter(Boolean).join("\n");

export type StoryMapping = { themes: { id: string; label: string; quote: string }[]; dropped: number; companies: string[] };

/** Coverage: which themes have at least one story, and which are gaps. */
export function coverage(themes: Theme[], stories: { id: string; title: string; mapping: StoryMapping | null }[]) {
  return themes.map((t) => ({ theme: t, stories: stories.filter((s) => s.mapping?.themes.some((x) => x.id === t.id)).map((s) => ({ id: s.id, title: s.title })) }));
}
