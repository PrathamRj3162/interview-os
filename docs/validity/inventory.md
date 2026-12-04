# Part A — Every number and label the app shows

State audited: v0.21.0, before the fixes in [REPORT.md](REPORT.md). "LLM" says what a language model decides, if anything.

| Feature | What the user sees | Inputs | Formula | LLM? | Same input → same output? | Word used |
|---|---|---|---|---|---|---|
| Interview rounds (DSA, two-problem, debugging, write-the-tests, HLD, LLD, behavioural, bar raiser, values, HR, hiring manager, project, resume, fundamentals, AI-use, full, company) | "Mock verdict: Hire", "72/100 · rubric 3.17/4" | Answers, code, whiteboard | `interview/verdict.ts:49` computeVerdict: weighted mean of 1–4 category scores (core ×2), then caps | Yes: scores each category 1–4 with quotes. Code drops unverifiable quotes, then computes the verdict | **No.** The verdict rules are deterministic; the category scores are not | verdict, score |
| — coding correctness inside those rounds | "Judge: Accepted, 10/10" | Judge submissions | `interview/engine.ts:538` judgeCorrectness | No | Yes | score |
| — scorecard | "Confidence", "Level estimate: SDE-2 bar", "Advance to the next round? Yes" | Verdict, evidence count | `interview/quality.ts:57` buildScorecard | Inherits category scores | No | estimate, advance |
| — audit pass | "Audit downgrades" | Category scores | `interview/engine.ts:566`, `quality.ts:36` (lower only, one level) | Yes: proposes downgrades | No | — |
| — system design coverage | Checklist % | Verified quotes or whiteboard lines | `interview/design-report.ts:36` | Yes: claims items; code verifies | No | coverage |
| — complexity check | "You said O(n)…" | Answers, reference, timed test | `interview/quality.ts:108` | No | Yes | check |
| — trend | "+6 vs your average…" | Last 3 comparable rounds | `interview/quality.ts:145` | Inherits | No | trend |
| Machine coding | Core/extension tests, completeness and extensibility scores | Hidden tests, code diff | `mc/scoring.ts` | Only for the code-review categories | Tests: yes. Review: no | score |
| DSA with AI copilot | "planted flaws caught" | Final code, run log | `api/interview/[id]/complete` | No for flaws; yes for other categories | Flaws: yes | score |
| AI-assisted repo round | "Score 78", "Verdict: Lean Hire", "Process 7/10" | Visible tests, hidden tests, event log | `ai-round/score.ts:52` = 60·visible + 30·hidden + 10·process | No | Yes | score, **verdict** |
| OA simulator (incl. NQT-style) | "Overall 64%", section % | MCQ answers, judge results | `oa/engine.ts:141` mean of section % | No | Yes | score |
| Aptitude, work-style, CS MCQs, predict-the-output | Correct / incorrect | Answer | `oa/engine.ts:95` | No | Yes | correct |
| SQL lab | "Correct — your result matches" | Query result | `sql/grade.ts` | No | Yes | verdict (internal) |
| DSA judge | Accepted / wrong answer / too slow | Tests | `dsa/grade.ts:18` | No | Yes (timing near the limit can vary) | status |
| Loop simulator | "Decision: Hire", "No Hire (bar raiser)" | Round outcomes | `loops/engine.ts:60` decide | Inherits interview verdicts | No | **decision** |
| Dashboard | **"Readiness"**: coding accuracy, CS fundamentals, mock interviews | Accepted ÷ submitted, quiz %, mean interview score | `readiness.ts:23` | Inherits | Yes, given stored scores | **readiness** |
| XP, levels, tiers | "SDE-1 II", "Interview-ready fundamentals" | Activity | `progress/xp.ts:94` | Inherits interview scores | Yes, given stored scores | tier |
| Achievements | "Hireable: Get a Hire verdict" | Verdicts | `progress/achievements.ts:41` | Inherits | — | **hireable** |
| Resume score | 0–100 "practice heuristic" | Rule checks | `resume/rules.ts` | No | Yes | score |
| Company styles | Loop description | — | `interview/companies.ts` | No | — | — |
