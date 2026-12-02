import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { getPack, gradeOnJudge0, modifiedTests, packView } from "./grade";
import { bugOutcomes, processScore, roundScore, type RoundEvent } from "./score";
import type { AiMode } from "./types";

/** Database layer for repo rounds. All writes use the service role after an ownership check. */
export type AiAttempt = {
  id: string; user_id: string; pack_slug: string; kind: "ai_repo_fix" | "ai_repo_feature"; mode: AiMode; status: "in_progress" | "completed";
  started_at: string; duration_s: number; files: Record<string, string>; version: number; result: AiResult | null;
  judge_runs: number; last_judge_at: string | null; completed_at: string | null;
};
export type AiResult = {
  official: boolean; message?: string; problem?: { kind: "compile" | "crash" | "killed"; message: string };
  visible: { passed: number; total: number; failing: string[] }; hidden: { passed: number; total: number };
  process: ReturnType<typeof processScore>; score: number; verdict: ReturnType<typeof roundScore>["verdict"];
  bugs: ReturnType<typeof bugOutcomes>; testsModified: string[]; changedFiles: string[]; auto: boolean; minutesUsed: number;
  assistant: { messages: number; blocked: number; unavailableFromMin: number | null };
};

export const DAILY_ATTEMPTS = 10;
export const GRACE_MS = 15_000;

export async function loadAttempt(id: string, userId: string): Promise<AiAttempt | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await createAdminClient().from("ai_round_attempts").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  return (data as AiAttempt | null) ?? null;
}

export const deadlineOf = (a: Pick<AiAttempt, "started_at" | "duration_s">) => new Date(a.started_at).getTime() + a.duration_s * 1000;

export async function startAttempt(userId: string, slug: string, mode: AiMode): Promise<{ id?: string; error?: string }> {
  const pack = getPack(slug);
  if (!pack) return { error: "Unknown challenge." };
  const admin = createAdminClient();
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin.from("ai_round_attempts").select("id", { count: "exact", head: true }).eq("user_id", userId).gte("started_at", since);
  if ((count ?? 0) >= DAILY_ATTEMPTS) return { error: `You've started ${DAILY_ATTEMPTS} repo rounds today. Try again tomorrow.` };
  const { data: open } = await admin.from("ai_round_attempts").select("id").eq("user_id", userId).eq("status", "in_progress").limit(1).maybeSingle();
  if (open) return { id: open.id };
  const { data, error } = await admin.from("ai_round_attempts").insert({ user_id: userId, pack_slug: slug, kind: "ai_repo_fix", mode, duration_s: pack.meta.minutes * 60, files: packView(slug)!.files }).select("id").single();
  if (error || !data) return { error: error?.code === "42P01" ? "The AI round needs its database migration (0018)." : "Couldn't start the round. Try again." };
  return { id: data.id };
}

export async function logEvents(a: AiAttempt, events: { type: string; payload?: Record<string, unknown> }[]) {
  if (!events.length) return;
  await createAdminClient().from("ai_round_events").insert(events.slice(0, 20).map((e) => ({ attempt_id: a.id, user_id: a.user_id, type: e.type, payload: e.payload ?? {} })));
}

export async function loadEvents(a: Pick<AiAttempt, "id">): Promise<RoundEvent[]> {
  const { data } = await createAdminClient().from("ai_round_events").select("type, payload, created_at").eq("attempt_id", a.id).order("created_at").limit(5000);
  return (data ?? []).map((e) => ({ type: e.type as string, payload: (e.payload ?? {}) as Record<string, unknown>, at: new Date(e.created_at as string).getTime() }));
}

/** Autosave with optimistic versioning: a stale tab gets `conflict` instead of overwriting newer work. */
export async function saveFiles(a: AiAttempt, files: Record<string, string>, version: number): Promise<{ ok: true; version: number } | { ok: false; conflict?: boolean; closed?: boolean }> {
  if (a.status !== "in_progress" || Date.now() > deadlineOf(a) + GRACE_MS) return { ok: false, closed: true };
  const { data } = await createAdminClient().from("ai_round_attempts").update({ files, version: version + 1 }).eq("id", a.id).eq("version", version).eq("status", "in_progress").select("version").maybeSingle();
  return data ? { ok: true, version: data.version as number } : { ok: false, conflict: true };
}

/** Grades once (idempotent): the first request to claim the attempt does the judging; others read the result. */
export async function finalize(a: AiAttempt, auto: boolean): Promise<AiAttempt> {
  if (a.status === "completed") return a;
  const pack = getPack(a.pack_slug)!;
  const admin = createAdminClient();
  // Claim: bump judge_runs only if nobody else has started grading (last_judge_at unset or stale).
  const stale = new Date(Date.now() - 90_000).toISOString();
  const { data: claimed } = await admin.from("ai_round_attempts").update({ last_judge_at: new Date().toISOString(), judge_runs: a.judge_runs + 1 })
    .eq("id", a.id).eq("status", "in_progress").or(`last_judge_at.is.null,last_judge_at.lt.${stale}`).select("id").maybeSingle();
  if (!claimed) { await new Promise((r) => setTimeout(r, 1500)); return (await loadAttempt(a.id, a.user_id)) ?? a; }
  await logEvents(a, [{ type: "submit", payload: { auto } }]);
  const g = await gradeOnJudge0(a.pack_slug, a.files);
  const events = await loadEvents(a);
  const started = new Date(a.started_at).getTime();
  const proc = processScore(events, started);
  const official = g.status === "ok";
  const visible = official ? g.visible : { passed: 0, total: pack.meta.visibleTests, failing: [] };
  const hidden = official ? g.hidden : { passed: 0, total: pack.meta.hiddenTests };
  const { score, verdict } = roundScore(pack.meta, visible, hidden, proc.total);
  const kinds = Object.fromEntries(pack.meta.bugs.map((b) => [b.id, b.kind]));
  const assistantEvents = events.filter((e) => e.type === "assistant_reply" || e.type === "assistant_blocked");
  const unavailable = events.find((e) => e.type === "assistant_reply" && e.payload.unavailable);
  const result: AiResult = {
    official, ...(official ? {} : { message: g.status === "unavailable" ? g.message : undefined }),
    ...(g.status === "ok" && g.problem ? { problem: { kind: g.problem.kind, message: g.problem.message.slice(0, 3000) } } : {}),
    visible, hidden, process: proc, score, verdict,
    bugs: official ? bugOutcomes(pack.map, g.perTest, events, started, kinds) : [],
    testsModified: modifiedTests(pack, a.files),
    changedFiles: Object.keys(a.files).filter((p) => a.files[p] !== pack.candidate[p]),
    auto, minutesUsed: Math.round((Math.min(Date.now(), deadlineOf(a)) - started) / 60_000),
    assistant: { messages: events.filter((e) => e.type === "assistant_msg").length, blocked: assistantEvents.filter((e) => e.type === "assistant_blocked").length, unavailableFromMin: unavailable ? Math.round((unavailable.at - started) / 60_000) : null },
  };
  // An unofficial result (judge down) leaves the attempt open so Submit can be retried; time-ups still complete.
  const done = official || auto;
  const { data } = await admin.from("ai_round_attempts").update({ result, ...(done ? { status: "completed", completed_at: new Date().toISOString() } : { last_judge_at: null }) }).eq("id", a.id).select("*").maybeSingle();
  return (data as AiAttempt | null) ?? a;
}

/** Auto-submits once time is up (with the last autosave). */
export async function settle(a: AiAttempt): Promise<AiAttempt> {
  if (a.status === "in_progress" && Date.now() > deadlineOf(a) + GRACE_MS) return finalize(a, true);
  return a;
}
