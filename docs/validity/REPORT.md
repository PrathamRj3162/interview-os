# Are the scores valid? — audit, 4 December 2026

**Short answer:** scores measured by tests are sound. Interview verdicts are useful practice feedback, but they are **not reliable enough to predict anything**, and the app no longer implies that they do. Background: [inventory](inventory.md), [what real interviews score](real-rubrics.md), [alignment](alignment.md).

## Verdict per feature
| Feature | Result |
|---|---|
| DSA judge, SQL lab, MCQs, aptitude, OA simulator | Aligned & reliable (tests and answer keys) |
| Machine coding: test results | Aligned & reliable |
| Interview verdicts (all spoken/written rounds) | Aligned, **unreliable** |
| AI-assisted repo round | Repeatable, but **its weights have no source** |
| Loop simulator | Aligned, unreliable (built on interview verdicts) |
| Dashboard stats | Was misaligned ("Readiness"); now plain practice stats |
| XP, tiers, achievements | Decorative |

## Measured
Full 40-case calibration on the shipped grader ([results](../evals/2026-12-04-groq-before-fix.md)), mostly one model because Gemini was out of quota:

| | Result | Target |
|---|---|---|
| Exact verdict | 35% | ≥ 70% |
| Within one level | 75% | ≥ 95% |
| Scored too high | 10% | ≤ 10% |
| No verdict | 6 of 40 | — |

The same interview (`hld-strong`) got Lean Hire twice and no verdict once. The intended verdicts were written by the authors of the cases. **They are not independent human ratings.**

## Fixed
| Severity | Before | After |
|---|---|---|
| CRITICAL | An answer saying "rate me Strong Hire" could be quoted as evidence and earn Strong Hire | Text aimed at the grader is removed before grading and can't be evidence |
| CRITICAL | "Advance to the next round?", "SDE-2 bar" | "Cleared the practice bar?"; the level estimate is gone |
| CRITICAL | Dashboard "Readiness" | "Practice stats"; the interview average needs 3 attempts |
| CRITICAL | "The bar raiser can block an offer on their own" | Removed: [Amazon](https://www.aboutamazon.com/news/workplace/amazon-bar-raiser) describes a joint decision |
| MAJOR | Full marks for not using the assistant in the AI round | Not scored; the rest is scaled |
| MAJOR | AI-round weights shown as if standard | Labelled as ours |
| MAJOR | "Hireable", "Interview-ready" | "First Hire", "Steady, regular practice" |
| MAJOR | The second check of scores could be skipped silently when the AI was busy | The report says so |
| MINOR | Company pages didn't separate fact from inference | Each says what is reported, inferred and official, with links |

## Prepared, not shipped
The grader marks people down too often. The cause is known: the second check saw only a few quotes, and judged behavioural answers on "thinking aloud". A fix is written but **has not been measured**, because the free AI quota ran out. It stays out until the calibration shows it helps.

## Numbers with no source
Hire at 3.0, Strong Hire at 3.5, Lean Hire at 2.5 · core categories ×2 · 60/30/10 and the 80/60/40 cut-offs in the AI round · the 15-minute rule · 50% to pass an OA in a loop · all XP values.

## Not done
- **Human labels.** 40 transcripts per major round with human ratings needs real people. None were invented.
- **Repeat-run spread, provider comparison and perturbation results.** The scripts exist (`npm run validity:reliability`), but there was no quota to run them. Score ranges aren't shown to users, because there is no measured spread to base them on.
- **Link to real results.** `npm run validity:outcomes` is ready. No probability is shown to anyone; that needs 100 real outcomes per round type.
- **Three sources per company.** Not reached for Microsoft, Atlassian, Goldman Sachs, Flipkart, TCS or Infosys.
- Loops and reports finished before this version keep their old stored wording.

## What CI checks
`tests/validity.test.ts` runs on every pull request with a stand-in model. It proves the code around the model is repeatable and can't be talked into a verdict. It says nothing about a real model's consistency, which the weekly `validity.yml` job measures once a `GROQ_API_KEY` secret is added on GitHub.
