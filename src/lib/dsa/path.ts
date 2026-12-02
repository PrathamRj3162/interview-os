import { PROBLEMS } from "./bank";
import { PATTERNS, PATTERN_BY_SLUG } from "./patterns";
import type { Problem } from "./types";

/**
 * Pattern tagging, prerequisites and the 12-week path. Every problem gets ONE primary pattern (the most specific
 * pattern its topics match), and every pattern lists the patterns to learn first. The path is computed from the bank,
 * so new problems join it automatically.
 */
export const FOUNDATION = { slug: "arrays-strings", title: "Arrays, strings & maths", topics: ["Array", "String", "Strings", "Math", "Sorting", "Matrix", "Prefix sums", "Simulation", "Counting", "Prefix product", "Difference array", "Geometry", "Sieve", "Voting", "Bit manipulation"] } as const;

export const PREREQS: Record<string, string[]> = {
  "arrays-strings": [],
  hashing: ["arrays-strings"],
  "two-pointers": ["arrays-strings"],
  "sliding-window": ["two-pointers", "hashing"],
  stack: ["arrays-strings"],
  "binary-search": ["arrays-strings"],
  intervals: ["arrays-strings"],
  "linked-lists": ["two-pointers"],
  trees: ["stack"],
  heaps: ["arrays-strings"],
  greedy: ["arrays-strings"],
  graphs: ["trees", "hashing"],
  backtracking: ["trees"],
  "dynamic-programming": ["backtracking", "hashing"],
};

// Most specific first: a problem tagged ["Graph", "BFS"] is a graph problem, not a generic array one.
const ORDER = ["dynamic-programming", "backtracking", "graphs", "trees", "heaps", "intervals", "linked-lists", "binary-search", "sliding-window", "stack", "two-pointers", "greedy", "hashing"];

export function patternOf(p: Pick<Problem, "topics">): string {
  for (const slug of ORDER) if (PATTERN_BY_SLUG[slug]?.topics.some((t) => p.topics.includes(t))) return slug;
  if (p.topics.includes("BFS") || p.topics.includes("DFS") || p.topics.includes("Dijkstra") || p.topics.includes("MST") || p.topics.includes("Bellman-Ford")) return "graphs";
  if (p.topics.includes("Trie")) return "trees";
  if (p.topics.includes("Queue") || p.topics.includes("Monotonic deque")) return "sliding-window";
  if (p.topics.includes("Memoization") || p.topics.includes("Interval DP")) return "dynamic-programming";
  return FOUNDATION.slug;
}

export const patternTitle = (slug: string) => (slug === FOUNDATION.slug ? FOUNDATION.title : PATTERN_BY_SLUG[slug]?.title ?? slug);

/** All prerequisites of a pattern, nearest first (transitive, no duplicates). */
export function prereqChain(slug: string): string[] {
  const out: string[] = [];
  const walk = (s: string) => { for (const q of PREREQS[s] ?? []) if (!out.includes(q)) { out.push(q); walk(q); } };
  walk(slug);
  return out;
}

export type Week = { week: number; title: string; patterns: string[]; problems: { slug: string; title: string; difficulty: string }[]; round: { label: string; href: string } };

const WEEKS: { title: string; patterns: string[]; round: { label: string; href: string } }[] = [
  { title: "Foundations", patterns: ["arrays-strings", "hashing"], round: { label: "A 30-minute DSA round (Easy)", href: "/interview/new?kind=dsa" } },
  { title: "Two pointers & sliding window", patterns: ["two-pointers", "sliding-window"], round: { label: "Write-the-tests round", href: "/interview/new?kind=test_writing" } },
  { title: "Stacks & prefix sums", patterns: ["stack"], round: { label: "Debugging round", href: "/interview/new?kind=debugging" } },
  { title: "Binary search", patterns: ["binary-search"], round: { label: "A DSA round (Medium)", href: "/interview/new?kind=dsa" } },
  { title: "Linked lists & intervals", patterns: ["linked-lists", "intervals"], round: { label: "Two-problem round", href: "/interview/new?kind=dsa_pair" } },
  { title: "Trees", patterns: ["trees"], round: { label: "A DSA round (Medium)", href: "/interview/new?kind=dsa" } },
  { title: "Heaps & greedy", patterns: ["heaps", "greedy"], round: { label: "Debugging round", href: "/interview/new?kind=debugging" } },
  { title: "Graphs I", patterns: ["graphs"], round: { label: "A DSA round (Medium)", href: "/interview/new?kind=dsa" } },
  { title: "Graphs II", patterns: ["graphs"], round: { label: "Two-problem round", href: "/interview/new?kind=dsa_pair" } },
  { title: "Backtracking", patterns: ["backtracking"], round: { label: "Write-the-tests round", href: "/interview/new?kind=test_writing" } },
  { title: "Dynamic programming I", patterns: ["dynamic-programming"], round: { label: "A DSA round (Medium)", href: "/interview/new?kind=dsa" } },
  { title: "Dynamic programming II & OA week", patterns: ["dynamic-programming"], round: { label: "A full online assessment", href: "/oa" } },
];

const RANK = { easy: 0, medium: 1, hard: 2 } as const;

/** The 12-week path: ~10 problems a week, Easy → Hard, each problem used once; repeat patterns split the pool. */
export function twelveWeekPath(perWeek = 10): Week[] {
  const used = new Set<string>();
  const byPattern = new Map<string, Problem[]>();
  for (const p of PROBLEMS) {
    const k = patternOf(p);
    byPattern.set(k, [...(byPattern.get(k) ?? []), p]);
  }
  for (const xs of byPattern.values()) xs.sort((a, b) => RANK[a.difficulty] - RANK[b.difficulty] || a.title.localeCompare(b.title));
  return WEEKS.map((w, i) => {
    const repeatIdx = WEEKS.slice(0, i).filter((x) => x.patterns.join() === w.patterns.join()).length;
    const repeats = WEEKS.filter((x) => x.patterns.join() === w.patterns.join()).length;
    const pool = w.patterns.flatMap((pt) => byPattern.get(pt) ?? []).filter((p) => !used.has(p.slug));
    // A pattern taught over two weeks: the first takes the easiest problems, the second the hardest that remain.
    const pick = (repeats > 1 && repeatIdx > 0 ? pool.slice(-perWeek) : pool.slice(0, perWeek)).sort((a, b) => RANK[a.difficulty] - RANK[b.difficulty]);
    pick.forEach((p) => used.add(p.slug));
    return { week: i + 1, title: w.title, patterns: w.patterns, problems: pick.map((p) => ({ slug: p.slug, title: p.title, difficulty: p.difficulty })), round: w.round };
  });
}

export const ALL_PATTERN_SLUGS = [FOUNDATION.slug, ...PATTERNS.map((p) => p.slug)];
