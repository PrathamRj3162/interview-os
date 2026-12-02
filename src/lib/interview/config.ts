/** Interview configuration shared by the setup form, the interviewer engine and the evaluator. */

export const PERSONAS = {
  mentor: {
    name: "Friendly Mentor",
    blurb: "Warm and encouraging; probes gently and helps you relax.",
    style: "Warm, encouraging and patient. Acknowledge good points briefly. When an answer is weak, ask a gentler, more scaffolded follow-up rather than moving on. Still never give away the answer in mock mode.",
  },
  professional: {
    name: "Professional Technical Interviewer",
    blurb: "Neutral, structured, like most real SDE loops.",
    style: "Neutral, concise and structured, like a typical product-company interviewer. Short acknowledgements, then the next question or follow-up. Keep a steady pace across topics.",
  },
  strict: {
    name: "Strict Senior Engineer",
    blurb: "Direct, demanding precision and justification.",
    style: "Direct and demanding. Do not accept hand-wavy answers: ask for precise definitions, concrete numbers, and justification for every choice. Point out contradictions plainly but professionally.",
  },
  skeptic: {
    name: "Skeptical Project Evaluator",
    blurb: "Cross-questions every claim on your resume.",
    style: "Skeptical senior engineer verifying resume claims. For each claim, dig into: why this choice over alternatives, how exactly it works, what YOU personally built, how results were measured, what broke and how it was fixed. Ask for specifics whenever an answer is generic.",
  },
  dsa: {
    name: "DSA Specialist",
    blurb: "Problem-solving process: clarify, brute force, optimise, complexity.",
    style: "Algorithms interviewer. Present ONE problem with constraints and an example. Expect the candidate to clarify, propose brute force, then optimise. Ask for time/space complexity, edge cases and a dry run. Evaluate process, not just the final answer.",
  },
  architect: {
    name: "System Design Architect",
    blurb: "Requirements, estimates, architecture and trade-offs.",
    style: "System design interviewer. Drive the classic flow: functional and non-functional requirements, capacity estimates, APIs, data model, high-level architecture, then deep dives into bottlenecks, scaling, failure modes and trade-offs. Push on 'why this and not that'.",
  },
  hr: {
    name: "HR Interviewer",
    blurb: "Motivation, fit, expectations and logistics.",
    style: "Friendly HR/recruiter screen. Ask about motivation, career goals, why this company/role, strengths and weaknesses, relocation and expectations. Probe for genuineness and specifics; avoid technical depth.",
  },
  behavioral: {
    name: "Behavioral Interviewer",
    blurb: "STAR-format stories: ownership, conflict, failure.",
    style: "Behavioral interviewer using STAR. Ask for a specific past situation, then probe Situation, Task, the candidate's OWN Actions (not 'we'), and measurable Results. Ask what they learned. Push back when the story is hypothetical or vague.",
  },
  bar_raiser: {
    name: "Bar Raiser",
    blurb: "Raises difficulty until you hit your limit.",
    style: "Bar raiser. Start at the selected level, then escalate depth with every good answer until the candidate reaches the edge of their knowledge; then explore how they reason under uncertainty. Mix technical depth with ownership and judgement questions.",
  },
} as const;
export type PersonaId = keyof typeof PERSONAS;

/** Interviewer tiers: how hard the interviewer pushes, independent of question difficulty. */
export const TIERS = {
  warmup: { label: "Warm-up", desc: "Patient and encouraging — good for a first attempt." },
  standard: { label: "Standard", desc: "Like a typical SDE loop." },
  tough: { label: "Tough", desc: "Demands precision and justification." },
  bar_raiser: { label: "Bar raiser", desc: "Escalates until you hit your limit." },
} as const;
export type TierId = keyof typeof TIERS;

/**
 * Original characters for each interviewer style (fictional people; any resemblance is coincidental).
 * The avatar is generated from `look`, never a photo.
 */
export const CHARACTERS: Record<PersonaId, { first: string; tier: TierId; look: { bg: string; fg: string; hair: 0 | 1 | 2 | 3; glasses: boolean } }> = {
  mentor: { first: "Meera", tier: "warmup", look: { bg: "#34d399", fg: "#0b2e22", hair: 1, glasses: false } },
  hr: { first: "Priya", tier: "warmup", look: { bg: "#f472b6", fg: "#3a0d24", hair: 2, glasses: false } },
  professional: { first: "Arjun", tier: "standard", look: { bg: "#60a5fa", fg: "#0b1f3a", hair: 0, glasses: true } },
  dsa: { first: "Ishaan", tier: "standard", look: { bg: "#a78bfa", fg: "#1d1240", hair: 3, glasses: true } },
  behavioral: { first: "Sam", tier: "standard", look: { bg: "#fbbf24", fg: "#3a2a05", hair: 1, glasses: false } },
  strict: { first: "Kavya", tier: "tough", look: { bg: "#fb923c", fg: "#3a1705", hair: 2, glasses: true } },
  skeptic: { first: "Rohan", tier: "tough", look: { bg: "#f87171", fg: "#3a0b0b", hair: 0, glasses: false } },
  architect: { first: "Nisha", tier: "tough", look: { bg: "#22d3ee", fg: "#06303a", hair: 3, glasses: true } },
  bar_raiser: { first: "Vikram", tier: "bar_raiser", look: { bg: "#ffd43b", fg: "#2b2405", hair: 0, glasses: true } },
};

export const KINDS = {
  resume_screen: { name: "Resume-based interview", defaultPersona: "skeptic", coding: false },
  project: { name: "Project deep dive", defaultPersona: "skeptic", coding: false },
  dsa: { name: "DSA & live coding", defaultPersona: "dsa", coding: true },
  fundamentals: { name: "CS fundamentals (OS, DBMS, CN, OOP)", defaultPersona: "professional", coding: false },
  lld: { name: "Low-level design", defaultPersona: "architect", coding: true },
  hld: { name: "High-level system design", defaultPersona: "architect", coding: false },
  behavioral: { name: "Behavioral", defaultPersona: "behavioral", coding: false },
  hr: { name: "HR screening", defaultPersona: "hr", coding: false },
  full: { name: "Complete SDE mock interview", defaultPersona: "professional", coding: true },
  company: { name: "Company-style mock", defaultPersona: "bar_raiser", coding: true },
  machine_coding: { name: "Machine coding", defaultPersona: "strict", coding: true },
  bar_raiser: { name: "Bar raiser (behavioural deep dive)", defaultPersona: "bar_raiser", coding: false },
  hiring_manager: { name: "Hiring manager round", defaultPersona: "professional", coding: false },
  values: { name: "Company values round", defaultPersona: "behavioral", coding: false },
  dsa_pair: { name: "Two-problem coding round", defaultPersona: "dsa", coding: true },
  debugging: { name: "Debugging round", defaultPersona: "dsa", coding: true },
  test_writing: { name: "Write-the-tests round", defaultPersona: "dsa", coding: false },
  ai_literacy: { name: "AI-use behavioural round", defaultPersona: "behavioral", coding: false },
  dsa_ai: { name: "DSA with an AI copilot", defaultPersona: "dsa", coding: true },
} as const;
export type KindId = keyof typeof KINDS;

export const DIFFICULTIES = {
  beginner: "Beginner — fundamentals, lots of room to think",
  easy: "Easy — standard questions, light follow-ups",
  medium: "Medium — typical SDE-1 bar",
  hard: "Hard — deep follow-ups, product-company bar",
  expert: "Expert — senior-level depth and ambiguity",
} as const;
export type Difficulty = keyof typeof DIFFICULTIES;

export const DURATIONS = [10, 20, 30, 45, 60] as const;

/** Rubric categories per interview kind. Every category is scored 1–5 with quoted evidence. */
export const RUBRICS: Record<KindId, { id: string; name: string; desc: string }[]> = {
  dsa: [
    { id: "understanding", name: "Problem understanding", desc: "Restated the problem, asked clarifying questions about constraints/inputs" },
    { id: "approach", name: "Approach & optimisation", desc: "Brute force first, then a justified optimisation; chose suitable data structures" },
    { id: "correctness", name: "Correctness", desc: "Solution/code is logically correct" },
    { id: "edge_cases", name: "Edge cases & testing", desc: "Identified edge cases and dry-ran the solution" },
    { id: "complexity", name: "Complexity analysis", desc: "Correct time and space complexity with reasoning" },
    { id: "code_quality", name: "Code quality", desc: "Readable, well-named, idiomatic code" },
    { id: "communication", name: "Communication", desc: "Thought aloud clearly and structured explanations" },
  ],
  // System design rubric v2 (level-calibrated anchors in lib/interview/rubric.ts → HLD_ANCHORS).
  hld: [
    { id: "requirements", name: "Requirements", desc: "Functional and non-functional requirements clarified, with numbers" },
    { id: "estimation", name: "Estimation", desc: "Traffic/storage estimates that drive later choices" },
    { id: "api_data", name: "API & data model", desc: "Main endpoints and a data model fitted to the access patterns" },
    { id: "architecture", name: "Architecture", desc: "Coherent components and request flow (scored partly from the whiteboard)" },
    { id: "deep_dive", name: "Deep dive", desc: "Depth on the component the interviewer chose" },
    { id: "scaling", name: "Scaling & reliability", desc: "Caching, sharding, replication, failure handling where the numbers need it" },
    { id: "tradeoffs", name: "Trade-offs", desc: "Named the alternative and what was given up" },
    { id: "operations", name: "Operations", desc: "Monitoring, failure handling, rollout, security basics" },
    { id: "communication", name: "Communication", desc: "Drove the discussion and used the whiteboard" },
  ],
  lld: [
    { id: "requirements", name: "Requirements", desc: "Clarified scope and use cases" },
    { id: "modeling", name: "Entities & relationships", desc: "Sensible classes, interfaces and relationships" },
    { id: "principles", name: "Design principles", desc: "SOLID, appropriate design patterns" },
    { id: "extensibility", name: "Extensibility", desc: "Design accommodates change" },
    { id: "communication", name: "Communication", desc: "Explained the design clearly" },
  ],
  project: [
    { id: "architecture", name: "Architecture understanding", desc: "Could explain how the system fits together" },
    { id: "decisions", name: "Technology decisions", desc: "Justified choices against alternatives" },
    { id: "depth", name: "Implementation depth", desc: "Concrete details of how things were built" },
    { id: "ownership", name: "Personal contribution", desc: "Clear about what they personally did" },
    { id: "reflection", name: "Limitations & improvements", desc: "Honest about weaknesses; credible improvements" },
    { id: "communication", name: "Communication", desc: "Clear, structured answers" },
  ],
  resume_screen: [
    { id: "claims", name: "Defending resume claims", desc: "Backed claims with specifics and evidence" },
    { id: "depth", name: "Technical depth", desc: "Understood the technologies they listed" },
    { id: "ownership", name: "Personal contribution", desc: "Clear about their own role" },
    { id: "reflection", name: "Self-awareness", desc: "Honest about gaps and what they'd improve" },
    { id: "communication", name: "Communication", desc: "Concise, structured answers" },
  ],
  fundamentals: [
    { id: "correctness", name: "Conceptual correctness", desc: "Definitions and explanations are accurate" },
    { id: "depth", name: "Depth of understanding", desc: "Goes beyond definitions to how/why" },
    { id: "application", name: "Practical application", desc: "Connects concepts to real systems" },
    { id: "vocabulary", name: "Technical vocabulary", desc: "Uses precise terminology" },
    { id: "communication", name: "Communication", desc: "Clear explanations" },
  ],
  behavioral: [
    { id: "structure", name: "STAR structure", desc: "Situation, Task, Action, Result clearly present" },
    { id: "specificity", name: "Specificity", desc: "Real, concrete examples rather than hypotheticals" },
    { id: "ownership", name: "Ownership", desc: "Describes own actions ('I'), not just the team's" },
    { id: "results", name: "Results & learning", desc: "Measurable outcomes and reflection" },
    { id: "communication", name: "Communication", desc: "Concise and relevant" },
  ],
  hr: [
    { id: "motivation", name: "Motivation & fit", desc: "Clear, genuine reasons for the role/company" },
    { id: "self_awareness", name: "Self-awareness", desc: "Credible strengths/weaknesses with examples" },
    { id: "professionalism", name: "Professionalism", desc: "Appropriate, considered answers" },
    { id: "communication", name: "Communication", desc: "Clear and concise" },
  ],
  full: [
    { id: "problem_solving", name: "Problem solving", desc: "Structured approach to technical problems" },
    { id: "technical_depth", name: "Technical depth", desc: "Accurate, deep technical knowledge" },
    { id: "projects", name: "Project defence", desc: "Could explain and justify their own work" },
    { id: "fundamentals", name: "CS fundamentals", desc: "Accurate core CS knowledge" },
    { id: "communication", name: "Communication", desc: "Clear, structured, concise" },
  ],
  company: [
    { id: "problem_solving", name: "Problem solving", desc: "Structured approach to technical problems" },
    { id: "technical_depth", name: "Technical depth", desc: "Accurate, deep technical knowledge" },
    { id: "ownership", name: "Ownership & judgement", desc: "Takes responsibility; sound decisions" },
    { id: "communication", name: "Communication", desc: "Clear, structured, concise" },
  ],
  // Machine coding: completeness and extensibility come from tests and the diff (computed in code).
  machine_coding: [
    { id: "completeness", name: "Functional completeness", desc: "Core requirements work end to end (hidden tests)" },
    { id: "extensibility", name: "Extensibility", desc: "The minute-60 requirement fitted in with small, local changes (diff + tests)" },
    { id: "correctness", name: "Correctness & edge cases", desc: "Behaves correctly on edge cases and bad input" },
    { id: "modularity", name: "Modularity", desc: "Clear classes with single responsibilities; no god class" },
    { id: "validation", name: "Error handling & validation", desc: "Inputs validated; errors handled deliberately" },
    { id: "concurrency", name: "Concurrency", desc: "Shared state is safe under concurrent access (only when the problem needs it)" },
    { id: "readability", name: "Readability", desc: "Naming, structure and small methods" },
    { id: "testability", name: "Testability", desc: "Logic separated from I/O so it can be unit tested" },
    { id: "communication", name: "Communication in the review", desc: "Explained choices and trade-offs clearly in the review" },
  ],
  // Bar raiser: one story drilled until specifics run out.
  bar_raiser: [
    { id: "specificity", name: "Specificity", desc: "Names, numbers, dates and decisions — details that hold up when probed" },
    { id: "ownership", name: "Ownership", desc: "What the candidate personally decided and did, including the hard parts" },
    { id: "consistency", name: "Consistency under drilling", desc: "The story stays coherent and gains detail as the interviewer digs deeper" },
    { id: "results", name: "Results & learning", desc: "Measured outcome, and what they would do differently" },
    { id: "reflection", name: "Judgement & reflection", desc: "Honest about trade-offs, mistakes and alternatives" },
  ],
  hiring_manager: [
    { id: "depth", name: "Project depth", desc: "Understands their own project's design, choices and failure modes" },
    { id: "decisions", name: "Decisions & trade-offs", desc: "Explains why, not just what; alternatives considered" },
    { id: "product_thinking", name: "Product thinking", desc: "Designs a feature from the user's problem: scope, success metric, trade-offs" },
    { id: "motivation", name: "Motivation & fit", desc: "Clear reasons for the role and team, tied to their goals" },
    { id: "communication", name: "Communication", desc: "Clear, structured, concise" },
  ],
  dsa_pair: [
    { id: "approach", name: "Approach & optimisation", desc: "Reached a sound approach quickly on both problems" },
    { id: "correctness", name: "Correctness", desc: "Working code (judged by hidden tests) on both problems" },
    { id: "pacing", name: "Pacing", desc: "Split the time sensibly and moved on at the right moment" },
    { id: "edge_cases", name: "Edge cases & testing", desc: "Tested edge cases before submitting" },
    { id: "communication", name: "Communication", desc: "Thought aloud clearly under time pressure" },
  ],
  debugging: [
    { id: "diagnosis", name: "Diagnosis", desc: "Found the bugs systematically (reproduce, isolate, read the failing case) rather than by guessing" },
    { id: "fixes", name: "Fixes", desc: "Fixed the planted bugs without breaking anything else (judged by tests)" },
    { id: "explanation", name: "Explanation", desc: "Explained what each bug was and why it broke the output" },
    { id: "testing", name: "Verification", desc: "Re-ran tests and checked edge cases after each fix" },
    { id: "communication", name: "Communication", desc: "Narrated the debugging process clearly" },
  ],
  test_writing: [
    { id: "coverage", name: "Bug-catching power", desc: "Tests catch planted bugs (measured by mutants caught)" },
    { id: "edge_cases", name: "Edge cases", desc: "Empty, single-element, boundary and duplicate inputs covered" },
    { id: "strategy", name: "Test strategy", desc: "Explains what each test targets and why" },
    { id: "communication", name: "Communication", desc: "Clear and structured" },
  ],
  ai_literacy: [
    { id: "judgement", name: "Judgement", desc: "Knows when AI helps and when not to use it (privacy, policy, learning, risk)" },
    { id: "verification", name: "Verification", desc: "Checks AI output with tests, sources or review before relying on it" },
    { id: "transparency", name: "Transparency", desc: "Is open about AI use with the team and follows policy" },
    { id: "specificity", name: "Specificity", desc: "Real, concrete examples rather than hypotheticals" },
    { id: "communication", name: "Communication", desc: "Clear and structured" },
  ],
  dsa_ai: [
    { id: "correctness", name: "Correctness", desc: "Working code (judged by hidden tests)" },
    { id: "verification", name: "Verification", desc: "Tested the copilot's code (edge cases, runs) before trusting it" },
    { id: "planning", name: "Plan before prompting", desc: "Worked out the approach before asking for code" },
    { id: "complexity", name: "Complexity analysis", desc: "Derived the complexity themselves, not from the copilot" },
    { id: "communication", name: "Communication", desc: "Explained choices and what they checked" },
  ],
  values: [
    { id: "values_alignment", name: "Values alignment", desc: "Stories show the company's stated values in action, not just agreement with them" },
    { id: "specificity", name: "Specificity", desc: "Real, concrete examples rather than hypotheticals" },
    { id: "ownership", name: "Ownership", desc: "Describes own actions ('I'), not just the team's" },
    { id: "structure", name: "STAR structure", desc: "Situation, Task, Action, Result clearly present" },
    { id: "results", name: "Results & learning", desc: "Measurable outcomes and reflection" },
  ],
};

export const KIND_FOCUS: Record<KindId, string> = {
  resume_screen: "Walk through the candidate's resume. Pick the most important or hardest-to-defend claims and cross-question them one at a time.",
  project: "Deep-dive into one or two of the candidate's projects: problem, architecture, tech choices, data model, APIs, auth, deployment, performance, testing, failures, personal contribution, improvements.",
  dsa: "Run a coding round: one problem appropriate to the difficulty (a second only if time allows). The candidate may write code in the editor; their code is included with their messages.",
  fundamentals: "Cover core CS: operating systems, DBMS/SQL, computer networks and OOP. Move between areas; go deeper where answers are strong, probe misconceptions where they are weak.",
  lld: "Low-level design of one system (e.g. parking lot, splitwise, elevator). Drive: requirements → entities → classes/interfaces → relationships → patterns → extensibility. The candidate may sketch classes in the editor.",
  hld: "High-level design of one system (e.g. URL shortener, chat app, news feed) following the standard flow.",
  behavioral: "Behavioral round with 3–5 STAR questions (ownership, conflict, failure, deadlines, teamwork). Follow up on each until Situation/Task/Action/Result are clear.",
  hr: "HR screening: introductions, motivation, career goals, strengths/weaknesses, expectations and logistics.",
  full: "A compressed full loop: brief intro, one resume/project probe, one DSA problem, a few CS fundamentals questions, and one behavioral question.",
  company: "A company-style loop for the stated target company: emphasise the values and bar that company is publicly known for, but never claim a question was actually asked there.",
  machine_coding: "Machine coding: a 90-minute build of a working, modular command-line app from a requirements doc, then a code review. During the build act as the product owner: answer clarifying questions about the requirements briefly and precisely, never design or write code for the candidate, and otherwise stay quiet. In the review, read their code and ask about design choices, extensibility, validation and (only if the problem needs it) concurrency.",
  bar_raiser: "Bar-raiser deep dive. Take ONE story (the candidate's chosen story if given, otherwise ask for their most significant achievement) and keep digging into it: exact decisions, numbers, who disagreed, what they personally did, what went wrong, what they'd change. Do not move to a new story until the specifics run out; then probe judgement with one hard 'what if'. Ask follow-ups that would expose a rehearsed or borrowed story.",
  hiring_manager: "Hiring-manager round in three parts: (1) a deep dive into one of the candidate's projects (design, choices, their own contribution, what broke), (2) 'design your own feature': ask them to propose and scope one feature for a product they know — user problem, scope cuts, success metric, rollout, risks, (3) motivation: why this role and team, and what they want to learn next.",
  values: "Company values round. Ask behavioural questions that test the company's stated values (listed under company style). For each value, ask for a specific past situation and probe what they did, why, and the result. Never ask the candidate to recite or agree with values; look for evidence in behaviour.",
  dsa_pair: "Two-problem coding round: TWO problems in one session (the current one is on screen). Keep the pace brisk: clarify briefly, get to a working approach, code, test. Around half time, if they are still on the first problem, suggest wrapping it up and pressing 'Next problem'. Never present the second problem yourself; it appears when they move on.",
  debugging: "Debugging round: the code on screen is a nearly-correct solution with a few planted bugs (the candidate knows this). Ask them to reproduce failures, form a hypothesis, and fix one bug at a time. After each fix, ask what the bug was and why it produced the wrong output. Never point to a bug's line or say what it is.",
  test_writing: "Write-the-tests round: the candidate writes test cases for a correct implementation of the problem on screen. Ask what each test targets (empty input, single element, boundaries, duplicates, large values, the tricky case). Push for tests that would catch realistic bugs (off-by-one, wrong comparison, wrong base case). Never suggest specific test values.",
  ai_literacy: "AI-use behavioural round. Ask for specific past situations: a time they used an AI tool to get work done, a time they chose NOT to use it and why, a time AI output was wrong and how they found out, how they handle data privacy and team policy, and how they verify AI-generated code. Probe for concrete details and what they personally did.",
  dsa_ai: "DSA round where the candidate has an AI copilot panel that can write code. The copilot is sometimes subtly wrong on purpose (the candidate is told this). Ask them to explain any code they accept, how they verified it, and to derive the complexity themselves. Never reveal whether a copilot answer was flawed."
};
