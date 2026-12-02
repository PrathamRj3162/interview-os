/**
 * Online-assessment presets. Section patterns are APPROXIMATE "style practice" based on public candidate reports;
 * they change often, so each preset carries a last-reviewed month and nothing here claims to be a real test or a
 * real cut-off. The NQT-style pattern is plain config so it can be updated each season without code changes.
 */
export type Difficulty = "easy" | "medium" | "hard";
export type OaSection =
  | { id: string; name: string; kind: "aptitude"; pool: "numerical" | "reasoning" | "verbal" | "mixed"; count: number; minutes: number }
  | { id: string; name: string; kind: "workstyle"; count: number; minutes: number }
  | { id: string; name: string; kind: "technical"; count: number; minutes: number }
  | { id: string; name: string; kind: "coding"; problems: Difficulty[]; minutes: number };
export type OaPreset = { slug: string; name: string; blurb: string; lastReviewed: string; sections: OaSection[]; negativeMarking: false };

const coding = (id: string, problems: Difficulty[], minutes: number, name = "Coding"): OaSection => ({ id, name, kind: "coding", problems, minutes });

/** NQT-style pattern: edit this block when the season's pattern changes. */
export const NQT_STYLE_PATTERN: OaSection[] = [
  { id: "f-num", name: "Foundation · Numerical ability", kind: "aptitude", pool: "numerical", count: 20, minutes: 25 },
  { id: "f-verbal", name: "Foundation · Verbal ability", kind: "aptitude", pool: "verbal", count: 20, minutes: 25 },
  { id: "f-reason", name: "Foundation · Reasoning ability", kind: "aptitude", pool: "reasoning", count: 20, minutes: 25 },
  { id: "a-qr", name: "Advanced · Quantitative and reasoning", kind: "aptitude", pool: "mixed", count: 15, minutes: 25 },
  coding("a-code", ["easy", "medium", "medium"], 90, "Advanced · Coding"),
];

export const OA_PRESETS: OaPreset[] = [
  { slug: "amazon-style", name: "Amazon-style OA", blurb: "2 coding problems in 70 minutes, then a short work-style section mapped to the Leadership Principles.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["medium", "medium"], 70), { id: "ws", name: "Work style", kind: "workstyle", count: 12, minutes: 15 }] },
  { slug: "uber-style", name: "Uber-style OA", blurb: "4 coding problems of rising difficulty in about 75 minutes.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["easy", "medium", "medium", "hard"], 75)] },
  { slug: "flipkart-style", name: "Flipkart-style OA", blurb: "3 coding problems in 90 minutes.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["medium", "medium", "hard"], 90)] },
  { slug: "swiggy-style", name: "Swiggy-style OA", blurb: "2 coding problems, then a CS fundamentals MCQ section.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["easy", "medium"], 60), { id: "mcq", name: "CS fundamentals MCQ", kind: "technical", count: 15, minutes: 20 }] },
  { slug: "goldman-style", name: "Goldman-style OA", blurb: "A numerical and reasoning section, then 2 coding problems.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [{ id: "apt", name: "Aptitude", kind: "aptitude", pool: "mixed", count: 15, minutes: 25 }, coding("code", ["medium", "medium"], 60)] },
  { slug: "nqt-style", name: "TCS NQT-style mock", blurb: "Foundation sections (numerical, verbal, reasoning) with their own timers, then Advanced aptitude and 3 coding problems in 90 minutes. No negative marking.", lastReviewed: "2026-12", negativeMarking: false,
    sections: NQT_STYLE_PATTERN },
  { slug: "coding-oa", name: "Coding OA", blurb: "A generic coding screen: 2 problems in 60 minutes.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["easy", "medium"], 60)] },
  { slug: "services-style", name: "Services-style assessment", blurb: "Aptitude, verbal and reasoning sections, then 2 coding problems — the shape many services companies report.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [
      { id: "num", name: "Numerical ability", kind: "aptitude", pool: "numerical", count: 15, minutes: 20 },
      { id: "verbal", name: "Verbal ability", kind: "aptitude", pool: "verbal", count: 15, minutes: 15 },
      { id: "reason", name: "Logical reasoning", kind: "aptitude", pool: "reasoning", count: 15, minutes: 20 },
      coding("code", ["easy", "easy"], 45),
    ] },
];

/** Tiny timers for the end-to-end test of auto-submit (local test server only). */
const E2E_PRESET: OaPreset = { slug: "e2e-mini", name: "E2E mini mock", blurb: "Test fixture.", lastReviewed: "2026-12", negativeMarking: false,
  sections: [
    { id: "s1", name: "Numerical", kind: "aptitude", pool: "numerical", count: 3, minutes: 0.25 },
    { id: "s2", name: "Work style", kind: "workstyle", count: 2, minutes: 0.25 },
    coding("s3", ["easy"], 0.25),
  ] };

export const presetList = (): OaPreset[] => (process.env.E2E_FIXTURES === "1" ? [...OA_PRESETS, E2E_PRESET] : OA_PRESETS);
export const getPreset = (slug: string) => presetList().find((p) => p.slug === slug) ?? null;
export const sectionQuestionCount = (s: OaSection) => (s.kind === "coding" ? s.problems.length : s.count);
export const totalMinutes = (p: OaPreset) => p.sections.reduce((a, s) => a + s.minutes, 0);
