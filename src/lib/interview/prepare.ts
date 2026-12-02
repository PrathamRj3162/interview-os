import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loadGate } from "@/lib/content/gate";
import { MC_PROBLEMS } from "@/lib/mc/problems";
import { initialMcWorkspace } from "@/lib/mc/server";
import { mcMeta } from "@/lib/mc/meta";
import { PROBLEMS, PROBLEM_BY_SLUG, DIFFICULTY_POOL } from "@/lib/dsa/bank";
import { initialWorkspace } from "@/lib/dsa/server";
import { COMPANY_BY_NAME } from "./companies";
import { MUTATION_PROBLEMS, applyMutants, pickBugs } from "@/lib/dsa/mutations";


/**
 * Fills in the per-kind fields of a new interview row (shared by the setup form and the loop simulator):
 * machine coding gets a visible problem and a workspace; DSA gets a problem (chosen, or a fresh one at this
 * difficulty, favouring the company's commonly reported topics) and a workspace. Returns an error message or null.
 * `supabase` reads the user's own submissions/profile (RLS); pass the user's client.
 */
export async function prepareRound(supabase: SupabaseClient, userId: string, row: Record<string, unknown>, opts: { chosenProblem?: string | null } = {}): Promise<string | null> {
  const kind = row.kind as string;
  const preferred = async (fallback: string) => {
    if (row.language) return row.language as string;
    const { data: prof } = await supabase.from("profiles").select("preferred_language").eq("id", userId).maybeSingle();
    return (prof?.preferred_language as string | undefined) ?? fallback;
  };
  if (kind !== "machine_coding") row.mc_problem = null;
  else {
    const gate = await loadGate();
    const visible = MC_PROBLEMS.filter((p) => gate.visible(mcMeta(p)));
    if (!visible.length) return "Machine coding problems are still being reviewed. Try again soon.";
    const want = row.mc_problem as string | null | undefined;
    const pick = want && visible.some((p) => p.slug === want) ? want : visible[Math.floor(Math.random() * visible.length)].slug;
    const ws = initialMcWorkspace(await preferred("java"));
    Object.assign(row, { mc_problem: pick, phase: "build", language: ws.language, workspace: ws });
  }
  // Debugging: a mutation-ready problem with 2–3 planted bugs in its JavaScript reference.
  // Write-the-tests: the clean reference; the candidate writes tests against it.
  // DSA with a copilot: a mutation-ready problem, so every planted copilot flaw has a test that exposes it.
  if (kind === "dsa_ai") {
    const p = MUTATION_PROBLEMS[Math.floor(Math.random() * MUTATION_PROBLEMS.length)];
    Object.assign(row, { problem_slug: p.slug, phase: "intro", language: "javascript", ai_mode: "full", format: { type: "dsa_ai", slug: p.slug, seed: Math.floor(Math.random() * 2 ** 31) }, workspace: initialWorkspace(PROBLEM_BY_SLUG[p.slug], "javascript") });
    return null;
  }
  if (kind === "debugging" || kind === "test_writing") {
    const p = MUTATION_PROBLEMS[Math.floor(Math.random() * MUTATION_PROBLEMS.length)];
    const seed = Math.floor(Math.random() * 2 ** 31);
    if (kind === "debugging") {
      const bugs = pickBugs(p, seed);
      Object.assign(row, { problem_slug: p.slug, phase: "code", language: "javascript", format: { type: "debugging", slug: p.slug, seed, bugs: bugs.map((b) => b.id) }, workspace: { language: "javascript", code: applyMutants(p.source, bugs) } });
    } else {
      Object.assign(row, { problem_slug: null, language: "javascript", format: { type: "test_writing", slug: p.slug }, workspace: { tests: "" } });
    }
    return null;
  }
  if (kind === "dsa" || kind === "dsa_pair") {
    let slug = opts.chosenProblem ?? null;
    let second: string | null = null;
    if (!slug || kind === "dsa_pair") {
      const { data: done } = await supabase.from("submissions").select("problem_slug").eq("user_id", userId).eq("status", "accepted").limit(500);
      const solved = new Set((done ?? []).map((d) => d.problem_slug));
      let pool = PROBLEMS.filter((p) => DIFFICULTY_POOL[row.difficulty as string].includes(p.difficulty));
      const focus = row.company ? COMPANY_BY_NAME[row.company as string]?.dsaTopics ?? [] : [];
      const styled = pool.filter((p) => p.topics.some((t) => focus.includes(t)));
      if (styled.length) pool = styled;
      const fresh = pool.filter((p) => !solved.has(p.slug));
      const from = fresh.length ? fresh : pool;
      if (!slug) slug = from[Math.floor(Math.random() * from.length)].slug;
      if (kind === "dsa_pair") {
        // The second problem: a different one at least as hard, from the same (company-styled) pool when possible.
        const order = ["easy", "medium", "hard"];
        const first = PROBLEM_BY_SLUG[slug];
        const harder = from.filter((p) => p.slug !== slug && order.indexOf(p.difficulty) >= order.indexOf(first.difficulty));
        const rest = harder.length ? harder : PROBLEMS.filter((p) => p.slug !== slug && p.difficulty !== "easy");
        second = rest[Math.floor(Math.random() * rest.length)].slug;
      }
    }
    const language = await preferred("python");
    Object.assign(row, { problem_slug: slug, phase: "intro", language, workspace: initialWorkspace(PROBLEM_BY_SLUG[slug], language) });
    if (kind === "dsa_pair") row.format = { type: "pair", slugs: [slug, second], index: 0, switchedAt: null, codes: {} };
  }
  return null;
}
