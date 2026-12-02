import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { InterviewRow, CandidateContext } from "./engine";
import { storyText } from "@/lib/behavioral/themes";
import { getProblem } from "@/lib/dsa/bank";
import type { Turn } from "./analysis";

export async function loadInterview(supabase: SupabaseClient, id: string) {
  const { data } = await supabase
    .from("mock_interviews")
    .select("id, user_id, kind, difficulty, persona, mode, input_mode, company, language, duration_min, resume_id, status, started_at, ended_at, overall_score, report, problem_slug, phase, workspace, user_rating, rating_note, topic, project_id, design_case, mc_problem, mc_snapshot, story_id, loop_id, format")
    .eq("id", id)
    .maybeSingle();
  return data as (InterviewRow & { user_id: string; resume_id: string | null; status: string; input_mode: string; ended_at: string | null; overall_score: number | null; report: unknown; problem_slug: string | null; phase: string | null; workspace: unknown; user_rating: number | null; rating_note: string | null; topic: string | null; project_id: string | null; design_case: string | null; mc_problem: string | null; mc_snapshot: unknown; loop_id?: string | null; format?: unknown }) | null;
}

export async function loadTurns(supabase: SupabaseClient, id: string): Promise<(Turn & { id: number; created_at: string })[]> {
  const { data } = await supabase.from("interview_turns").select("id, role, content, code, board, created_at").eq("interview_id", id).order("id");
  return (data ?? []) as (Turn & { id: number; created_at: string })[];
}

/** Shared candidate context: profile + resume claims + projects (the cross-module link). */
/** Behavioural rounds: the candidate's story bank (and the chosen story, in full, for a bar-raiser round). */
export const STORY_KINDS = new Set(["behavioral", "bar_raiser", "values", "hiring_manager", "company", "full"]);
export async function loadStories(supabase: SupabaseClient, userId: string, kind: string, storyId: string | null) {
  if (!STORY_KINDS.has(kind)) return {};
  const { data } = await supabase.from("stories").select("id, title, situation, task, action, result, metrics").eq("user_id", userId).order("created_at").limit(12);
  const rows = (data ?? []) as { id: string; title: string; situation: string; task: string; action: string; result: string; metrics: string }[];
  const focus = storyId ? rows.find((r) => r.id === storyId) : undefined;
  return {
    stories: rows.map((r) => ({ title: r.title, text: `${r.situation} ${r.result}`.slice(0, 240) })),
    ...(focus ? { focusStory: { title: focus.title, text: storyText(focus).slice(0, 4000) } } : {}),
  };
}

/** DSA formats: a short note for the interviewer about this round's format (never reveals bugs or answers). */
export function roundNoteFor(iv: { kind: string; format?: unknown; started_at: string; duration_min: number }, now = Date.now()): string | undefined {
  const f = iv.format as { type?: string; index?: number; bugs?: string[]; slug?: string } | null | undefined;
  const elapsed = Math.round((now - new Date(iv.started_at).getTime()) / 60000);
  if (iv.kind === "dsa_pair" && f?.type === "pair") return `Two-problem round: the candidate is on problem ${(f.index ?? 0) + 1} of 2. ${elapsed} of ${iv.duration_min} minutes used; aim for about ${Math.round(iv.duration_min / 2)} minutes per problem.${(f.index ?? 0) === 0 && elapsed >= iv.duration_min / 2 ? " It is past half time: suggest they wrap up and move on with 'Next problem'." : ""}`;
  if (iv.kind === "debugging" && f?.type === "debugging") return `Debugging round in JavaScript: the code on screen has ${f.bugs?.length ?? 2} planted bugs (the candidate knows the count). Never reveal where they are or what they are.`;
  if (iv.kind === "test_writing" && f?.slug) {
    const p = getProblem(f.slug);
    if (p) return `Write-the-tests round for "${p.title}" (${p.fn}(${p.params.map((x) => `${x.name}: ${x.type}`).join(", ")}) → ${p.returns}). Statement: ${p.statement} Constraints: ${p.constraints.join("; ")}. The candidate writes test cases as [args] => expected and can check how many planted bugs their tests catch. Never suggest specific tests or reveal which bugs exist.`;
  }
  return undefined;
}

export async function loadCandidateContext(supabase: SupabaseClient, userId: string, resumeId: string | null, projectId: string | null = null): Promise<CandidateContext> {
  const [{ data: profile }, claimsRes, { data: projects }, analysisRes] = await Promise.all([
    supabase.from("profiles").select("full_name, target_role, experience_level").eq("id", userId).maybeSingle(),
    resumeId ? supabase.from("resume_claims").select("claim, risk, questions").eq("resume_id", resumeId) : Promise.resolve({ data: [] as { claim: string; risk: string | null; questions: { concern?: string } }[] }),
    projectId
      ? supabase.from("projects").select("title, description, technologies, analysis").eq("user_id", userId).eq("id", projectId).limit(1)
      : supabase.from("projects").select("title, description, technologies").eq("user_id", userId).limit(8),
    resumeId ? supabase.from("resume_analyses").select("rule_scores").eq("resume_id", resumeId).order("created_at", { ascending: false }).limit(1) : Promise.resolve({ data: [] as { rule_scores: { stats?: { skillsFound?: string[] } } }[] }),
  ]);
  const order = { high: 0, medium: 1, low: 2 } as Record<string, number>;
  const claims = ((claimsRes.data ?? []) as { claim: string; risk: string | null; questions: { concern?: string } }[])
    .sort((a, b) => (order[a.risk ?? "low"] ?? 3) - (order[b.risk ?? "low"] ?? 3))
    .map((c) => ({ claim: c.claim, risk: c.risk, concern: c.questions?.concern }));
  const skills = ((analysisRes.data?.[0] as { rule_scores?: { stats?: { skillsFound?: string[] } } } | undefined)?.rule_scores?.stats?.skillsFound) ?? [];
  return {
    name: profile?.full_name ?? null,
    role: profile?.target_role ?? null,
    experience: profile?.experience_level ?? null,
    claims,
    projects: ((projects ?? []) as (CandidateContext["projects"][number] & { analysis?: { summary?: string; architecture?: string } | null })[]).map((p) => ({
      title: p.title, technologies: p.technologies,
      // A project analysed from its GitHub repo carries a summary of what the code actually contains.
      description: [p.description, p.analysis?.summary, p.analysis?.architecture].filter(Boolean).join(" ").slice(0, 1500) || null,
    })),
    skills,
  };
}

export function minutesLeft(startedAt: string, durationMin: number, now = Date.now()) {
  return durationMin - (now - new Date(startedAt).getTime()) / 60000;
}
