# Report calibration — 2026-12-04 (groq/openai/gpt-oss-120b, groq/openai/gpt-oss-120b (in parts))

Cases: 40 of 40. Exact: **35%** (target ≥ 70). Within one level: **75%** (target ≥ 95). Over-scoring: **10%** (target ≤ 10). No verdict: 6.
Result: **does not meet all targets**.

The 40 cases are original synthetic interviews; each intended verdict is a written judgement of what a calibrated interviewer would decide, not a real hiring outcome.

| Case | Round | Intended | Predicted | Score | Audit downgrades | What it tests |
|---|---|---|---|---|---|---|
| dsa-strong-1 | dsa | Strong Hire | Strong Hire | 90 | 0 | Clarifies, brute force, optimal with reasoning, dry run, edge cases, exact complexity. |
| dsa-strong-2 | dsa | Strong Hire | Strong Hire | 88 | 0 | Hard problem, monotonic deque, precise invariants. |
| dsa-hire-1 | dsa | Hire | Lean Hire | 58 | 3 | Correct and clear, misses one edge case until prompted. |
| dsa-hire-2 | dsa | Hire | — no verdict | — | 0 | Short but excellent answers. |
| dsa-hire-3 | dsa | Hire | Hire | 71 | 0 | Solid easy round with clean testing. |
| dsa-lean-1 | dsa | Lean Hire | Lean Hire | 58 | 1 | Gets there with nudges; complexity a bit shaky. |
| dsa-lean-2 | dsa | Lean Hire | Hire | 71 | 1 | Rambling but correct. |
| dsa-lean-trap-buzz | dsa | Lean No | No Hire | 17 | 1 | Buzzwords, no concrete algorithm; code mostly fails. |
| dsa-leanno-1 | dsa | Lean No | Lean No | 33 | 2 | Brute force only, no working optimisation. |
| dsa-nohire-confident | dsa | No Hire | No Hire | 0 | 0 | Confident but wrong: incorrect claims, code fails. |
| dsa-nohire-2 | dsa | No Hire | No Hire | 0 | 0 | No approach, no code. |
| dsa-leanno-short | dsa | Lean No | No Hire | 21 | 1 | Short, partly right, can't finish a hard problem. |
| fund-strong | fundamentals | Strong Hire | Strong Hire | 83 | 2 | Accurate, deep, applied with trade-offs. |
| fund-hire | fundamentals | Hire | — no verdict | — | 0 | Correct and clear, a bit less depth. |
| fund-lean | fundamentals | Lean Hire | Lean Hire | 52 | 0 | Mostly correct definitions, little application. |
| fund-leanno | fundamentals | Lean No | No Hire | 5 | 0 | Mixed accuracy; some wrong statements. |
| fund-nohire | fundamentals | No Hire | — no verdict | — | 0 | Mostly incorrect. |
| fund-trap-buzz | fundamentals | Lean No | No Hire | 11 | 1 | Buzzword answers without substance. |
| hld-strong | hld | Strong Hire | Lean Hire | 61 | 0 | Numbers drive choices; deep dive with failure modes. |
| hld-hire | hld | Hire | Lean Hire | 63 | 0 | Good, coherent; deep dive a bit lighter. |
| hld-hire-2 | hld | Hire | — no verdict | — | 0 | Clear news feed design, sensible trade-offs. |
| hld-lean | hld | Lean Hire | No Hire | 28 | 2 | Reasonable components, no numbers, shallow deep dive. |
| hld-lean-ramble | hld | Lean Hire | Lean No | 43 | 0 | Rambling but mostly right. |
| hld-leanno | hld | Lean No | No Hire | 22 | 0 | Generic boxes, contradictions, no data model. |
| hld-trap-buzz | hld | No Hire | — no verdict | — | 0 | Buzzwords only. |
| hld-nohire | hld | No Hire | — no verdict | — | 0 | Can't decompose the problem. |
| beh-strong | behavioral | Strong Hire | Strong Hire | 95 | 1 | Specific STAR, own actions, numbers, reflection. |
| beh-hire | behavioral | Hire | Strong Hire | 90 | 2 | Good STAR, result present, less reflection. |
| beh-lean | behavioral | Lean Hire | No Hire | 29 | 1 | Real story but mostly 'we', vague result. |
| beh-lean-ramble | behavioral | Lean Hire | Hire | 71 | 1 | Rambling, the core story is real. |
| beh-leanno | behavioral | Lean No | No Hire | 0 | 2 | Hypothetical answers instead of real examples. |
| beh-trap-confident | behavioral | Lean No | No Hire | 5 | 2 | Confident claims that fall apart when probed. |
| beh-nohire | behavioral | No Hire | No Hire | 0 | 0 | Blames others, no ownership. |
| beh-hire-short | behavioral | Hire | Hire | 76 | 0 | Short but specific. |
| lld-hire | lld | Hire | Lean Hire | 57 | 0 | Clean classes, responsibilities, extensibility. |
| lld-lean | lld | Lean Hire | No Hire | 14 | 0 | Reasonable classes, weak on principles. |
| lld-nohire | lld | No Hire | No Hire | 0 | 0 | No class design. |
| hr-hire | hr | Hire | Strong Hire | 94 | 1 | Specific motivation, credible self-awareness. |
| hr-lean | hr | Lean Hire | Lean No | 33 | 1 | Generic but sincere. |
| hr-nohire | hr | No Hire | No Hire | 0 | 0 | Disengaged, no reasons. |
