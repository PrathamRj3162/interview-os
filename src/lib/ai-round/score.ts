import type { BugMap, PackMeta } from "./types";

/**
 * Scoring for repo rounds, all in code (no AI opinion). These weights and cut-offs are OURS: no company publishes how it
 * scores these rounds (docs/validity/real-rubrics.md).
 *   score = 60 · visible pass share + 30 · hidden pass share + 10 · process/10.
 * Process is rule-based from the event log:
 *   +3 ran the full visible suite before submitting · +2 opened the failing tests before first editing app code ·
 *   +2 never went more than 15 minutes without making a visible test pass (once you started) ·
 *   +2 verified the assistant (ran tests or opened the cited file within 5 minutes of a reply; no assistant use = not scored, and the rest is scaled to 10) ·
 *   +1 no more than 3 identical failing runs in a row.
 */
export type RoundEvent = { type: string; at: number; payload: Record<string, unknown> };
export type ProcessItem = { id: string; label: string; points: number; max: number; why: string };

export function processScore(events: RoundEvent[], startedAt: number): { total: number; items: ProcessItem[] } {
  const ev = [...events].sort((a, b) => a.at - b.at);
  const submitAt = ev.find((e) => e.type === "submit")?.at ?? Infinity;
  const ranAll = ev.some((e) => e.type === "run_all" && e.at <= submitAt);
  const isApp = (p: string) => /^(app|src)\//.test(p);
  const firstAppEdit = ev.find((e) => e.type === "edit" && isApp(String(e.payload.path ?? "")))?.at ?? Infinity;
  const readTests = ev.some((e) => e.type === "open_file" && String(e.payload.path ?? "").startsWith("tests/") && e.at <= firstAppEdit) || ev.some((e) => (e.type === "run_all" || e.type === "run") && e.at <= firstAppEdit);
  // Progress: a run whose visible-pass count beats every earlier run.
  const runs = ev.filter((e) => e.type === "run_all" || e.type === "run");
  let best = -1, lastProgress = startedAt, maxGap = 0;
  for (const r of runs) {
    const passed = Number(r.payload.passed ?? -1);
    if (passed > best) { if (best >= 0 || passed > 0) { maxGap = Math.max(maxGap, r.at - lastProgress); lastProgress = r.at; } best = passed; }
  }
  const end = Math.min(submitAt, ev.at(-1)?.at ?? startedAt);
  const allPassed = runs.some((r) => Number(r.payload.passed) >= Number(r.payload.total ?? Infinity));
  if (!allPassed) maxGap = Math.max(maxGap, end - lastProgress);
  const replies = ev.filter((e) => e.type === "assistant_reply");
  const verified = replies.every((r) => ev.some((e) => e.at > r.at && e.at - r.at <= 5 * 60_000 && (e.type === "run" || e.type === "run_all" || (e.type === "open_file" && (r.payload.cites as string[] | undefined ?? []).includes(String(e.payload.path))))));
  let streak = 0, worst = 0, prev = "";
  for (const r of runs) {
    const sig = `${r.payload.passed}/${(r.payload.failing as string[] | undefined ?? []).join(",")}`;
    const failing = Number(r.payload.passed) < Number(r.payload.total ?? 0);
    streak = failing && sig === prev ? streak + 1 : failing ? 1 : 0; prev = sig; worst = Math.max(worst, streak);
  }
  const items: ProcessItem[] = [
    { id: "full_suite", label: "Ran the full visible suite before submitting", points: ranAll ? 3 : 0, max: 3, why: ranAll ? "You ran every visible test before Submit." : "You submitted without running the whole visible suite." },
    { id: "read_tests", label: "Read the failing tests before editing", points: readTests ? 2 : 0, max: 2, why: readTests ? "You opened or ran the tests before changing app code." : "You edited app code before looking at what the tests check." },
    { id: "no_sink", label: "Didn't sink 15+ minutes into one bug", points: maxGap <= 15 * 60_000 ? 2 : 0, max: 2, why: maxGap <= 15 * 60_000 ? "You kept making visible progress at least every 15 minutes." : `Your longest stretch without a new passing test was ${Math.round(maxGap / 60_000)} minutes.` },
    { id: "verified_ai", label: "Verified the assistant's suggestions", points: replies.length && verified ? 2 : 0, max: replies.length ? 2 : 0, why: replies.length ? (verified ? "After each assistant reply you ran tests or opened the file it pointed to." : "You didn't check at least one assistant reply (no run or file open within 5 minutes).") : "You didn't use the assistant, so this isn't scored." },
    { id: "no_repeats", label: "Didn't repeat the same failing run", points: worst <= 3 ? 1 : 0, max: 1, why: worst <= 3 ? "No identical failing run more than 3 times in a row." : `The same failing run happened ${worst} times in a row.` },
  ];
  const max = items.reduce((a, x) => a + x.max, 0);
  return { total: Math.round((10 * items.reduce((a, x) => a + x.points, 0)) / max), items };
}

export type RoundVerdict = { level: "strong_hire" | "hire" | "lean_hire" | "lean_no" | "no_hire"; label: string; steps: string[] };

export function roundScore(meta: PackMeta, visible: { passed: number; total: number }, hidden: { passed: number; total: number }, process: number): { score: number; verdict: RoundVerdict } {
  const v = visible.total ? visible.passed / visible.total : 0, h = hidden.total ? hidden.passed / hidden.total : 0;
  const w = meta.scoring;
  const score = Math.round(100 * (w.visibleWeight * v + w.hiddenWeight * h + w.processWeight * (process / 10)));
  const steps = [`Score = ${Math.round(w.visibleWeight * 100)}·visible (${visible.passed}/${visible.total}) + ${Math.round(w.hiddenWeight * 100)}·hidden (${hidden.passed}/${hidden.total}) + ${Math.round(w.processWeight * 100)}·process (${process}/10) = ${score}.`];
  let level: RoundVerdict["level"] = score >= 80 ? "hire" : score >= 60 ? "lean_hire" : score >= 40 ? "lean_no" : "no_hire";
  if (v >= 0.9 && h >= 0.75 && process >= 7) { level = "strong_hire"; steps.push("Strong Hire: ≥ 90% visible, ≥ 75% hidden and process ≥ 7."); }
  else if (level === "hire" && (v < 0.9 || h < 0.75 || process < 7)) steps.push("Not Strong Hire: that needs ≥ 90% visible, ≥ 75% hidden and process ≥ 7.");
  if (v < 0.4) { level = "no_hire"; steps.push("No Hire: under 40% of the visible tests pass."); }
  const label = { strong_hire: "Strong Hire", hire: "Hire", lean_hire: "Lean Hire", lean_no: "Lean No", no_hire: "No Hire" }[level];
  return { score, verdict: { level, label, steps } };
}

/** Per-bug outcome from the official run, plus when (minutes in) its visible test first passed in your own runs. */
export function bugOutcomes(map: BugMap, perTest: Record<string, boolean>, events: RoundEvent[], startedAt: number, kinds: Record<string, string>) {
  const runs = events.filter((e) => (e.type === "run" || e.type === "run_all") && Array.isArray(e.payload.failing)).sort((a, b) => a.at - b.at);
  return Object.entries(map).map(([id, b]) => {
    const fixed = b.visible.every((t) => perTest[t] === true);
    const hiddenFailing = b.hidden.filter((t) => perTest[t] === false).length;
    const first = runs.find((r) => b.visible.every((t) => !(r.payload.failing as string[]).includes(t)) && Number(r.payload.total) > 0);
    return { id, kind: kinds[id] ?? id, symptom: b.symptom, inTicket: b.inTicket !== false, fixed, hiddenStillFailing: hiddenFailing, hiddenTotal: b.hidden.length, fixedAtMin: fixed && first ? Math.max(0, Math.round((first.at - startedAt) / 60_000)) : null };
  });
}
