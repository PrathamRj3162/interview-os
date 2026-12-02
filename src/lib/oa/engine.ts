import "server-only";
import { makeRng } from "@/lib/dsa/rng";
import { OA_PROBLEMS } from "@/lib/dsa/extra/oa";
import { sectionQuestions, GEN_BY_TOPIC, TOPICS_BY_SECTION, type AptQuestion } from "@/lib/aptitude/generators";
import { QUESTION_BY_ID, FUNDAMENTALS } from "@/lib/learn/fundamentals";
import { WORK_STYLE, WORK_STYLE_BY_ID } from "./workstyle";
import type { OaPreset, OaSection } from "./presets";

/**
 * Pure assessment engine: builds an attempt's plan from a seed, renders questions (the client copy carries no
 * answers), grades sections and handles section timing. The database layer (./server) only stores what this returns.
 */
export type PublicSection = { id: string; name: string; kind: OaSection["kind"]; minutes: number; count: number; problems?: string[]; startedAt?: string; submittedAt?: string; auto?: boolean };
export type SectionSecret = { seed?: number; ids?: string[]; perms?: number[][]; topics?: string[] };
/** Content-gate filter: items an admin pulled on /review are left out of new attempts. */
export type Allow = { aptitude?: (topic: string) => boolean; workStyle?: (id: string) => boolean };
export type Secret = { seed: number; sections: Record<string, SectionSecret> };
export type McqItem = { topic: string; q: string; options: string[]; answer: number; solution: string };
export type ClientMcq = Omit<McqItem, "answer" | "solution">;
export type McqResult = { kind: "mcq"; total: number; attempted: number; correct: number; secondsUsed: number; minutes: number; auto: boolean; byTopic: Record<string, [number, number]> };
export type CodingProblemResult = { slug: string; title: string; difficulty: string; topics: string[]; passed: number; total: number; status: string; submitted: boolean };
export type CodingResult = { kind: "coding"; total: number; score: number; problems: CodingProblemResult[]; secondsUsed: number; minutes: number; auto: boolean };
export type SectionResult = McqResult | CodingResult;
export type CodingAnswer = { language?: string; code?: string; best?: { passed: number; total: number; status: string } };
export type Answers = Record<string, { mcq?: Record<string, number>; coding?: Record<string, CodingAnswer> }>;

/** Network slack after the deadline before the server stops accepting a section's answers. */
export const GRACE_MS = 15_000;
const TECH_TOPICS = FUNDAMENTALS.map((t) => t.slug);

export function buildPlan(preset: OaPreset, seed: number, now = new Date(), allow: Allow = {}): { sections: PublicSection[]; secret: Secret } {
  const r = makeRng(seed);
  const used = new Set<string>();
  const secret: Secret = { seed, sections: {} };
  const sections = preset.sections.map((s, i): PublicSection => {
    const base: PublicSection = { id: s.id, name: s.name, kind: s.kind, minutes: s.minutes, count: s.kind === "coding" ? s.problems.length : s.count, ...(i === 0 ? { startedAt: now.toISOString() } : {}) };
    if (s.kind === "coding") {
      const problems = s.problems.map((d) => {
        const pool = OA_PROBLEMS.filter((p) => p.difficulty === d && !used.has(p.slug));
        const pick = r.pick(pool.length ? pool : OA_PROBLEMS.filter((p) => !used.has(p.slug)));
        used.add(pick.slug);
        return pick.slug;
      });
      return { ...base, problems };
    }
    if (s.kind === "aptitude") {
      const pools = s.pool === "mixed" ? (["numerical", "reasoning"] as const) : [s.pool];
      secret.sections[s.id] = { seed: r.int(1, 2 ** 30), topics: pools.flatMap((x) => TOPICS_BY_SECTION[x]).filter((t) => allow.aptitude?.(t) ?? true) };
    }
    else if (s.kind === "workstyle") {
      const ids = r.shuffle(WORK_STYLE.map((w) => w.id).filter((id) => allow.workStyle?.(id) ?? true)).slice(0, s.count);
      secret.sections[s.id] = { ids, perms: ids.map(() => r.shuffle([0, 1, 2, 3])) };
    } else {
      const pool = Object.values(QUESTION_BY_ID).filter((q) => TECH_TOPICS.includes(q.topic));
      const ids = r.shuffle(pool.map((q) => q.id)).slice(0, s.count);
      secret.sections[s.id] = { ids, perms: ids.map(() => r.shuffle([0, 1, 2, 3])) };
    }
    return base;
  });
  return { sections, secret };
}

function aptitudeItems(pool: string, seed: number, count: number, topics?: string[]): AptQuestion[] {
  const only = (sec: "numerical" | "reasoning" | "verbal") => (topics ? TOPICS_BY_SECTION[sec].filter((t) => topics.includes(t)) : TOPICS_BY_SECTION[sec]);
  if (pool !== "mixed") return sectionQuestions(seed, pool as "numerical" | "reasoning" | "verbal", count, only(pool as "numerical"));
  const a = sectionQuestions(seed, "numerical", Math.ceil(count / 2), only("numerical")), b = sectionQuestions(seed + 1, "reasoning", Math.floor(count / 2), only("reasoning"));
  return Array.from({ length: count }, (_, i) => (i % 2 === 0 ? a[i / 2] : b[(i - 1) / 2])).filter(Boolean);
}

const TOPIC_NAMES: Record<string, string> = Object.fromEntries(FUNDAMENTALS.map((t) => [t.slug, t.name]));

/** The full MCQ items of a section, answers included (server only). */
export function mcqItems(preset: OaPreset, sectionId: string, secret: Secret): McqItem[] {
  const s = preset.sections.find((x) => x.id === sectionId);
  const sec = secret.sections[sectionId];
  if (!s || !sec || s.kind === "coding") return [];
  if (s.kind === "aptitude") return aptitudeItems(s.pool, sec.seed!, s.count, sec.topics).map((q) => ({ topic: q.topic, q: q.q, options: q.options, answer: q.answer, solution: q.solution }));
  return (sec.ids ?? []).flatMap((id, i) => {
    const perm = sec.perms?.[i] ?? [0, 1, 2, 3];
    if (s.kind === "workstyle") {
      const w = WORK_STYLE_BY_ID[id];
      if (!w) return [];
      return [{ topic: w.lp, q: w.scenario, options: perm.map((k) => w.options[k]), answer: perm.indexOf(w.best), solution: `${w.lp}: ${w.why}` }];
    }
    const q = QUESTION_BY_ID[id];
    if (!q) return [];
    return [{ topic: TOPIC_NAMES[q.topic] ?? q.topic, q: q.q, options: perm.map((k) => q.options[k]), answer: perm.indexOf(q.answer), solution: q.why }];
  });
}

export const clientMcq = (items: McqItem[]): ClientMcq[] => items.map(({ topic, q, options }) => ({ topic, q, options }));

export const deadlineOf = (s: PublicSection) => (s.startedAt ? new Date(s.startedAt).getTime() + s.minutes * 60_000 : null);

export function gradeMcq(s: PublicSection, items: McqItem[], picked: Record<string, number> | undefined, submittedAt: number, auto: boolean): McqResult {
  const byTopic: Record<string, [number, number]> = {};
  let attempted = 0, correct = 0;
  items.forEach((it, i) => {
    const p = picked?.[String(i)];
    const ok = p === it.answer;
    if (p != null && p >= 0) attempted++;
    if (ok) correct++;
    const t = (byTopic[it.topic] ??= [0, 0]);
    t[0] += ok ? 1 : 0; t[1] += 1;
  });
  const started = s.startedAt ? new Date(s.startedAt).getTime() : submittedAt;
  return { kind: "mcq", total: items.length, attempted, correct, secondsUsed: Math.max(0, Math.min(s.minutes * 60, Math.round((submittedAt - started) / 1000))), minutes: s.minutes, auto, byTopic };
}

export function gradeCoding(s: PublicSection, coding: Record<string, CodingAnswer> | undefined, submittedAt: number, auto: boolean): CodingResult {
  const problems = (s.problems ?? []).map((slug): CodingProblemResult => {
    const p = OA_PROBLEMS.find((x) => x.slug === slug);
    const best = coding?.[slug]?.best;
    return { slug, title: p?.title ?? slug, difficulty: p?.difficulty ?? "medium", topics: (p?.topics ?? []).filter((t) => t !== "OA-style"), passed: best?.passed ?? 0, total: best?.total ?? 0, status: best?.status ?? "not_submitted", submitted: Boolean(best) };
  });
  const score = Math.round(problems.reduce((a, p) => a + (p.total ? p.passed / p.total : 0), 0) * 100) / 100;
  const started = s.startedAt ? new Date(s.startedAt).getTime() : submittedAt;
  return { kind: "coding", total: problems.length, score, problems, secondsUsed: Math.max(0, Math.min(s.minutes * 60, Math.round((submittedAt - started) / 1000))), minutes: s.minutes, auto };
}

/** Weakest areas across an attempt: aptitude/MCQ topics under 60% (≥2 questions) and coding problems not fully solved. */
export function weakAreas(sections: PublicSection[], results: Record<string, SectionResult>): { label: string; kind: "quiz" | "dsa"; link: string; why: string }[] {
  const out: { label: string; kind: "quiz" | "dsa"; link: string; why: string; rank: number }[] = [];
  for (const s of sections) {
    const r = results[s.id];
    if (!r) continue;
    if (r.kind === "mcq") {
      for (const [topic, [c, t]] of Object.entries(r.byTopic)) {
        if (t >= 2 && c / t < 0.6) out.push({ label: GEN_BY_TOPIC[topic]?.label ?? topic, kind: "quiz", link: s.kind === "aptitude" ? `/oa/aptitude?topic=${encodeURIComponent(topic)}` : s.kind === "workstyle" ? "/oa/work-style" : "/fundamentals", why: `${c}/${t} correct in ${s.name}`, rank: c / t });
      }
    } else {
      for (const p of r.problems) if (!p.total || p.passed < p.total) out.push({ label: `${p.title} (${p.topics.slice(0, 2).join(", ")})`, kind: "dsa", link: `/dsa/${p.slug}`, why: p.submitted ? `${p.passed}/${p.total} tests passed in ${s.name}` : `Not submitted in ${s.name}`, rank: p.total ? p.passed / p.total : 0 });
    }
  }
  return out.sort((a, b) => a.rank - b.rank).slice(0, 3).map(({ label, kind, link, why }) => ({ label, kind, link, why }));
}

/** A section's score as a percentage (MCQ: correct / total; coding: hidden-test share summed over problems). */
export const sectionPct = (r: SectionResult) => (r.total ? Math.round((100 * (r.kind === "mcq" ? r.correct : r.score)) / r.total) : 0);
/** Overall = the mean of section percentages (sections weigh equally, as most OA reports do). */
export function overallPct(sections: PublicSection[], results: Record<string, SectionResult>) {
  const xs = sections.map((s) => results[s.id]).filter(Boolean).map(sectionPct);
  return xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : 0;
}
