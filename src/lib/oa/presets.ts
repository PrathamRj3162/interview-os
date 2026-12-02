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
export type OaGroup = "product" | "finance" | "services" | "generic";
export type OaPreset = { slug: string; name: string; blurb: string; lastReviewed: string; sections: OaSection[]; negativeMarking: false; group?: OaGroup };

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
  { slug: "amazon-style", group: "product", name: "Amazon-style OA", blurb: "2 coding problems in 70 minutes, then a short work-style section mapped to the Leadership Principles.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["medium", "medium"], 70), { id: "ws", name: "Work style", kind: "workstyle", count: 12, minutes: 15 }] },
  { slug: "uber-style", group: "product", name: "Uber-style OA", blurb: "4 coding problems of rising difficulty in about 75 minutes.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["easy", "medium", "medium", "hard"], 75)] },
  { slug: "flipkart-style", group: "product", name: "Flipkart-style OA", blurb: "3 coding problems in 90 minutes.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["medium", "medium", "hard"], 90)] },
  { slug: "swiggy-style", group: "product", name: "Swiggy-style OA", blurb: "2 coding problems, then a CS fundamentals MCQ section.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["easy", "medium"], 60), { id: "mcq", name: "CS fundamentals MCQ", kind: "technical", count: 15, minutes: 20 }] },
  { slug: "goldman-style", group: "finance", name: "Goldman-style OA", blurb: "A numerical and reasoning section, then 2 coding problems.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [{ id: "apt", name: "Aptitude", kind: "aptitude", pool: "mixed", count: 15, minutes: 25 }, coding("code", ["medium", "medium"], 60)] },
  { slug: "nqt-style", group: "services", name: "TCS NQT-style mock", blurb: "Foundation sections (numerical, verbal, reasoning) with their own timers, then Advanced aptitude and 3 coding problems in 90 minutes. No negative marking.", lastReviewed: "2026-12", negativeMarking: false,
    sections: NQT_STYLE_PATTERN },
  { slug: "coding-oa", group: "generic", name: "Coding OA", blurb: "A generic coding screen: 2 problems in 60 minutes.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [coding("code", ["easy", "medium"], 60)] },
  { slug: "services-style", group: "services", name: "Services-style assessment", blurb: "Aptitude, verbal and reasoning sections, then 2 coding problems — the shape many services companies report.", lastReviewed: "2026-12", negativeMarking: false,
    sections: [
      { id: "num", name: "Numerical ability", kind: "aptitude", pool: "numerical", count: 15, minutes: 20 },
      { id: "verbal", name: "Verbal ability", kind: "aptitude", pool: "verbal", count: 15, minutes: 15 },
      { id: "reason", name: "Logical reasoning", kind: "aptitude", pool: "reasoning", count: 15, minutes: 20 },
      coding("code", ["easy", "easy"], 45),
    ] },
];

const tech = (count: number, minutes: number, name = "CS fundamentals MCQ"): OaSection => ({ id: "mcq", name, kind: "technical", count, minutes });
const apt = (count: number, minutes: number, pool: "numerical" | "reasoning" | "verbal" | "mixed" = "mixed", id = "apt", name = "Aptitude"): OaSection => ({ id, name, kind: "aptitude", pool, count, minutes });
const P = (slug: string, name: string, group: OaGroup, blurb: string, sections: OaSection[]): OaPreset => ({ slug, name, blurb, group, lastReviewed: "2026-12", negativeMarking: false, sections });

/**
 * 20 more company-style presets (added 2026-12). Each shape is the most common one in public candidate reports
 * (LeetCode Discuss, GeeksforGeeks, Glassdoor, Codeforces, Naukri Code360) from roughly 2024–2026; reports often
 * disagree, so every blurb says what varies. Sources per company: docs/OA-PATTERNS.md.
 */
export const MORE_OA_PRESETS: OaPreset[] = [
  P("google-style", "Google-style OA", "product", "2 algorithmic problems in 90 minutes (often graphs or DP). Some reports say 60 minutes; partial solutions have still advanced.",
    [coding("code", ["medium", "hard"], 90)]),
  P("microsoft-style", "Microsoft-style OA", "product", "2 coding problems in about 90 minutes, sometimes followed by a few CS fundamentals MCQs. Some drives report 3 problems.",
    [coding("code", ["medium", "medium"], 90), tech(8, 15)]),
  P("atlassian-style", "Atlassian-style OA", "product", "2–3 coding problems in 90 minutes; reports stress correct, readable code over exotic algorithms.",
    [coding("code", ["easy", "medium", "medium"], 90)]),
  P("adobe-style", "Adobe-style OA", "product", "Aptitude and reasoning MCQs, a CS fundamentals section, then 2 coding problems. Section sizes vary by drive.",
    [apt(15, 20), tech(15, 20), coding("code", ["medium", "medium"], 60)]),
  P("samsung-rd-style", "Samsung R&D-style test", "product", "One long problem in 3 hours — reports describe a proctored test where you must pass every test case, often a simulation or backtracking task.",
    [coding("code", ["hard"], 180)]),
  P("salesforce-style", "Salesforce-style OA", "product", "3 coding problems with long story-style statements in 90 minutes, proctored with camera on.",
    [coding("code", ["easy", "medium", "medium"], 90)]),
  P("oracle-style", "Oracle-style assessment", "product", "Mostly MCQs — aptitude, CS fundamentals (OS, DBMS, OOP, output prediction) — then 2 coding problems. Older drives were 90+ MCQs.",
    [apt(20, 25), tech(20, 25), coding("code", ["easy", "medium"], 60)]),
  P("walmart-style", "Walmart-style OA", "product", "CS fundamentals MCQs (OOP, OS, DBMS, networks, SQL), then 2 easy-to-medium coding problems — about 75 minutes. Some drives report separate cut-offs per section.",
    [tech(20, 35), coding("code", ["easy", "medium"], 40)]),
  P("intuit-style", "Intuit-style OA", "product", "3–4 problems from easy to hard. Some reports say each question has its own timer and you can't go back; here the section has one timer.",
    [coding("code", ["easy", "medium", "medium", "hard"], 90)]),
  P("paypal-style", "PayPal-style OA", "product", "1–2 DSA problems (heaps and greedy come up often) plus a short CS basics MCQ section — 60 to 90 minutes.",
    [tech(8, 15), coding("code", ["easy", "medium"], 60)]),
  P("visa-style", "Visa-style OA", "product", "4 coding problems in 70 minutes (two easy, a medium, a hard). Reports advise finishing the first two fast.",
    [coding("code", ["easy", "easy", "medium", "hard"], 70)]),
  P("cisco-style", "Cisco-style OA", "product", "A long MCQ section (networks, OS, DBMS, DSA) plus 2 coding problems — about 90 minutes. Some years were coding only.",
    [tech(30, 40), coding("code", ["medium", "medium"], 50)]),
  P("nutanix-style", "Nutanix-style OA", "product", "2–3 DSA problems of varying difficulty in 90 minutes. Interviews then lean on OS, memory and Linux.",
    [coding("code", ["medium", "medium", "hard"], 90)]),
  P("phonepe-style", "PhonePe-style OA", "product", "4 competitive-programming-style problems in 90 minutes (DP and trees come up). Reports say partial solves still advanced.",
    [coding("code", ["medium", "medium", "hard", "hard"], 90)]),
  P("meesho-style", "Meesho-style OA", "product", "3 medium-to-hard DSA problems in a long, proctored sitting. Reported lengths vary from 90 to 165 minutes; this uses 120.",
    [coding("code", ["medium", "hard", "hard"], 120)]),
  P("servicenow-style", "ServiceNow-style OA", "product", "About 10–15 CS fundamentals MCQs and 1–2 coding problems in 60 to 90 minutes; SQL sometimes appears.",
    [tech(12, 20), coding("code", ["easy", "medium"], 50)]),
  P("deshaw-style", "D. E. Shaw-style OA", "finance", "Coding problems plus technical and aptitude MCQs — formats range from 60 to 120 minutes. Some reports say coding questions must be done in order.",
    [coding("code", ["medium", "medium", "hard"], 80), tech(10, 20, "Technical MCQ"), apt(10, 20)]),
  P("morgan-stanley-style", "Morgan Stanley-style OA", "finance", "Aptitude MCQs, technical MCQs, then 2 coding problems — about 70 to 90 minutes. Some roles add SQL or bug fixing.",
    [apt(7, 15), tech(8, 15, "Technical MCQ"), coding("code", ["easy", "medium"], 50)]),
  P("jpmorgan-style", "JPMorgan-style OA", "finance", "2 easy-to-medium coding problems in 60 minutes, proctored with webcam and mic.",
    [coding("code", ["easy", "medium"], 60)]),
  P("arcesium-style", "Arcesium-style OA", "finance", "Quantitative aptitude, technical MCQs (output prediction, OOP, SQL), then 2 coding problems in 45 minutes. Reports mention per-section cut-offs.",
    [apt(15, 20, "numerical", "apt", "Quantitative aptitude"), tech(15, 15, "Technical aptitude"), coding("code", ["medium", "medium"], 45)]),
];

/** Tiny timers for the end-to-end test of auto-submit (local test server only). */
const E2E_PRESET: OaPreset = { slug: "e2e-mini", name: "E2E mini mock", blurb: "Test fixture.", lastReviewed: "2026-12", negativeMarking: false,
  sections: [
    { id: "s1", name: "Numerical", kind: "aptitude", pool: "numerical", count: 3, minutes: 0.25 },
    { id: "s2", name: "Work style", kind: "workstyle", count: 2, minutes: 0.25 },
    coding("s3", ["easy"], 0.25),
  ] };

const ALL_PRESETS = [...OA_PRESETS, ...MORE_OA_PRESETS];
export const presetList = (): OaPreset[] => (process.env.E2E_FIXTURES === "1" ? [...ALL_PRESETS, E2E_PRESET] : ALL_PRESETS);
export const getPreset = (slug: string) => presetList().find((p) => p.slug === slug) ?? null;
export const sectionQuestionCount = (s: OaSection) => (s.kind === "coding" ? s.problems.length : s.count);
export const totalMinutes = (p: OaPreset) => p.sections.reduce((a, s) => a + s.minutes, 0);
