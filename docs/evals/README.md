# Report calibration results

`npm run eval:reports` runs the real evaluator (rubric scoring with verified quotes, the audit pass, the fixed verdict rules) on the 40-case calibration set in `src/lib/evals/` and writes `<date>-<provider>.md` and `.json` here.

Targets: **≥ 70% exact**, **≥ 95% within one level**, **≤ 10% over-scoring** (a verdict above the intended one).

The cases are original synthetic interviews. Each intended verdict is a written judgement of what a calibrated interviewer would decide, not a real hiring outcome. Real-world checks come from "Was this feedback accurate?" and the outcomes candidates log.

Needs a working AI provider in `web/.env.local` (for example a Groq key). With `AI_MOCK=1` the run only checks the pipeline; mock numbers are not a calibration.
