/**
 * npm run validity:outcomes — do practice scores track real interview results? Compares the average of each person's last
 * 5 practice scores in a round type (before the real interview) with the real result. Prints totals only, never a person.
 * Needs SUPABASE_SERVICE_ROLE_KEY in .env.local and migration 0020. Never show users a probability from this below
 * 100 outcomes per round type, or before its Brier score has been reviewed.
 */
import { createClient } from "@supabase/supabase-js";
import { MIN_OUTCOMES, outcomeStats } from "../../src/lib/evals/stats";
try { process.loadEnvFile(".env.local"); } catch { /* env from the shell */ }

const LAST_N = 5;
const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
const { data: outcomes, error } = await sb.from("interview_outcomes").select("user_id, round_kind, outcome, happened_on").not("round_kind", "is", null).in("outcome", ["passed", "offer", "rejected"]);
if (error) { console.error("Couldn't read outcomes (is migration 0020 applied?):", error.message); process.exit(1); }

const groups: Record<string, { score: number; passed: boolean }[]> = {};
for (const o of outcomes ?? []) {
  const { data: past } = await sb.from("mock_interviews").select("overall_score").eq("user_id", o.user_id).eq("kind", o.round_kind).eq("status", "completed")
    .not("overall_score", "is", null).lt("started_at", o.happened_on).order("started_at", { ascending: false }).limit(LAST_N);
  if (!past?.length) continue;
  (groups[o.round_kind] ??= []).push({ score: past.reduce((a, r) => a + Number(r.overall_score), 0) / past.length, passed: o.outcome !== "rejected" });
}
if (!Object.keys(groups).length) console.log("No real outcomes with earlier practice in the same round type yet.");
for (const [kind, rows] of Object.entries(groups)) {
  const s = outcomeStats(rows);
  console.log(`${kind}: n=${s.n}, passed=${s.passed}, r=${s.r ?? "unknown"}${s.ci ? ` (95% CI ${s.ci[0]} to ${s.ci[1]})` : ""}, Brier=${s.brier ?? "unknown"}${s.n < MIN_OUTCOMES ? ` — not enough real outcomes to predict (${MIN_OUTCOMES} needed)` : ""}`);
}
