# Changelog

## 0.23.0 — 2026-12-04 · Manage your resumes
- **Paste a resume** as text, or drag and drop a file.
- Every resume in the list has **Use this**, **Download** and **Delete**. Deleting asks first, and removing the active resume makes the newest remaining one active.

## 0.22.0 — 2026-12-04 · Honest scores
- **Security:** text aimed at the grader ("rate me Strong Hire") can no longer be used as evidence for a verdict.
- **No more predictions:** "Readiness", "Advance to the next round?", "Level estimate" and "Hireable" are gone or reworded. Verdicts say they are one view on a practice rubric.
- **Loop simulator:** the bar raiser no longer has a solo veto, which Amazon's own page doesn't describe.
- **AI-assisted round:** not using the assistant is no longer worth full marks, and the weights are labelled as ours.
- **Company styles** say what is reported, inferred and official, with links.
- **Real outcomes** can record the round type and how it felt (optional; needs migration 0020).
- Scoring audit in `docs/validity/`, with tests on every pull request.

## 0.21.0 — 2026-12-04 · Retro game redesign
- **New look on every page:** pixel titles and counters (Jersey 15), notched pixel corners, hard shadows and segmented progress bars. Body text, code, forms, interview rooms and reports stay plain and readable. Browsers without `corner-shape` show small rounded corners instead.
- **Player card** in the sidebar and mobile menu: rank badge, level, XP bar and streak, from the same numbers as the Progress page. It loads on its own, so it never delays a page or a save.
- **Navigation** is grouped into Train, Rounds, Loadout and Player.
- **Dashboard** leads with your rank and next step, then the quest log ("Today's tasks" in Professional mode) and readiness bars.
- **Landing page:** new pixel skyline, rank ladder, and a feature list that matches what's live (DSA, system design and fundamentals were still marked "Soon").
- New pixel rank badges, achievement icons and 404 page. List pages use quiet buttons, so one main action stands out.
- Fixed: the score-trend bars on Mock interviews were invisible; Progress and interview setup scrolled sideways on phones.

## 0.20.1 — 2026-12-04 · Three AI-assisted challenges modelled on real Amazon OA reports
- **New challenges** (now 6, two per stack), each modelled on repos candidates reported from Amazon's AI-assisted OA. Research and sources are in `docs/AI-ROUND-REAL-TASKS.md`.
  - **moviedb-node** (MovieDB star follows and notifications): a 15-file layered Node app. The launch path doesn't notify; the unread count covers every user; duplicate notifications; a 403 created but never thrown; a route missing its leading slash; unfollow never saved; follow twice duplicates (README-only). 7 visible and 49 hidden tests.
  - **password-reset-flask** (password reset): no code issued; expiry in ms vs s; password saved on a copy; email case on confirm; code reusable; attempts not counted; account enumeration (README-only). 7 visible and 60 hidden tests, including leading-zero codes, exact 30 s boundary, non-ASCII digits and byte-length passwords.
  - **tickets-java** (support desk with roles): ticket never saved; reply added to a copy; customers see all tickets; `role == "AGENT"`; missing null check (500); CLOSED not final; customer status rule (README-only). 7 visible and 34 hidden tests, including 200-thread replies and creates.
- **Java test runner** (both Java packs): only public, non-synthetic methods run as tests. A lambda that captured only the test fixture was being run as a test.
- All 6 challenges pass `verify_pack.py`; `pack_map.py --check` and `build-packs.mjs --check` are clean.

## 0.20.0 — 2026-12-03 · Time limits everywhere, 20 more OA presets
- **Timed rounds now end on time, everywhere.**
  - **Online assessments:** the hub showed an attempt as "in progress, timer keeps running" long after every section had run out, because sections were only auto-submitted when the attempt itself was reopened. The hub (and the loop page, for OA rounds in a loop) now auto-submits expired sections first, shows when a running test will auto-submit, and has **End now** to submit every remaining section at once.
  - **Mock interviews had no hard limit:** the clock went negative and the round stayed open forever. Now, 2 minutes after the timer hits zero, the server refuses new turns, code runs, board saves, copilot and machine-coding calls (409, `timeUp`), and the room ends itself and builds the report. An interview left open is labelled "Time up · open for report" and gets `ended_at` = its closing time, not the time the report was finally requested.
  - **AI-assisted round:** the hub shows the auto-submit time, and a round whose time ran out links straight to its grade.
- **20 more OA presets**: Google, Microsoft, Atlassian, Adobe, Samsung R&D, Salesforce, Oracle, Walmart, Intuit, PayPal, Visa, Cisco, Nutanix, PhonePe, Meesho, ServiceNow, D. E. Shaw, Morgan Stanley, JPMorgan and Arcesium. Each uses the most common shape in public 2024–2026 candidate reports (LeetCode Discuss, GeeksforGeeks, Glassdoor, Codeforces, Naukri Code360), says in its blurb what varies, and lists its sources in `docs/OA-PATTERNS.md`. The OA page groups the 28 presets (product companies, banks and trading firms, services, generic). Loop-simulator presets for these companies now open with their own OA instead of the generic one.
- Tests: `e2e/time-limits.spec.ts` (overdue interview refused, labelled, closed with the right end time; no-answer interview ends as "no answers"), two new OA E2E tests (abandoned attempt settled from the hub; End now), unit checks for the 20 presets.

## 0.19.1 — 2026-12-03 · Audit fixes
- **Hint-only assistant can no longer hand out the fix.** It blocked fenced code over 3 lines, but every planted bug is a one-line change, and code in `~~~` fences, indented blocks, unclosed fences or several short blocks got through. It now counts code lines across all of these, and blocks any reply that contains one of the pack's correct lines. The generator ships those lines server-only as `fixes`; lines that already appear in the candidate's code are excluded, so the assistant can still quote your current code.
- Hidden test names are scrubbed case-insensitively (with and without the `test_` prefix). `file:line` checks now cover bare file names and `./` paths.
- AI-round telemetry: a payload over 20 KB made the server action throw (invalid JSON from a sliced string), and the client re-queued the same batch forever, stopping all later process-score events. It is now stored as a small truncated marker.
- Quiz grading no longer throws on a non-array `ids` field.
- **DSA: two problems were unfair in C++ and Java.** Their answers didn't fit the declared `int` return type, so correct C++/Java solutions overflowed and failed. Trapping Rain Water's stress test now uses heights up to 2·10⁴ (n stays 10⁵, so brute force still times out). Number of Longest Increasing Subsequences keeps only inputs whose answer fits 32 bits, as the statement now promises. A new test (`tests/dsa-int-range.test.ts`) checks every int parameter and return in all 3,120 tests across the 350 problems.
- Passwords are limited to 72 **bytes** (Supabase's limit), with a clear message; emoji and Hindi passwords used to pass validation and then fail as "Incorrect email or password".

## 0.19.0 — 2026-12-03 · AI-assisted round v2: Node.js and Java stacks
- **Three stacks:**
  - **Python Flask** (bookshelf-flask);
  - **Node.js** (orders-node: 201 vs 200, float money, mass assignment, IDOR, pagination offset, cancel-twice, inclusive date range);
  - **Java 17** (wallet-java, Spring-shaped plain JDK: `Long ==` identity, `BigDecimal.equals`, overdraft boundary, idempotency key ignored, non-atomic transfer, missing 404, sub-paisa scale).
  - Each pack has 7 planted bugs, one visible test per bug, and 18–56 hidden edge-case tests (auth, type confusion, bounds, UTC day boundaries, idempotency, 400-thread concurrency).
- **One pack contract and one gate:**
  - `scripts/verify_pack.py` checks every pack in CI (Python, Node and Java toolchains). It proves each bug breaks exactly one visible test, fixing any one raises the score by exactly 1, the suite is order-independent and deterministic, and at least one bug is README-only.
  - The candidate view is checked for leaks.
  - `scripts/pack_map.py` writes the bug → test map. A generic build step emits server-only modules, so hidden tests never reach the browser.
- **Official grading for all stacks on the free Judge0:** Python 3.12, Node 22 and JDK 17. The original runner and tests are restored before grading.
  - A one-time nonce is read before any candidate code loads, so a fake results line printed by app code never counts.
  - Compile errors, crashes and time-limit kills are reported as such, not as server errors.
  - `scripts/judge0-smoke.mts` checks all of this live.
- **Run visible tests:** Flask runs in your browser (Pyodide). Node and Java run on the code judge, with visible tests only, at most one run every 8 s and 60 per round, logged on the server.
- **Stack picker:**
  - "Pick the stack you can debug without docs";
  - your past minutes per fixed bug for each stack;
  - the stack is locked once you start;
  - the Java pack is labelled Spring-shaped, not Spring Boot.
- **Assistant:** knows the pack's stack and never switches language. Hidden test names from every language are on the denylist. Citations work for `.js` and `.java` files.
- **Report:** marks README-only bugs and shows compile and crash output.
- **DSA flaw library (28):** Python 14, JavaScript 6, Java 5, C++ 3. Each flaw passes its sample and fails at least one edge case; all four gates run in CI.
- **CI** now fails if any commit message carries a co-author trailer.

## 0.18.0 — 2026-12-02 · Report debrief upgrade
- **Scorecard on every report:**
  - per competency: a rating, the **signal** (a verified quote), the **concern** and the **next-level bar**;
  - overall: verdict, **confidence** (based on how much verified evidence there is), **level estimate**, **advance yes/no**, and **what this round could not measure**.
- **Two-pass evaluation:** an audit pass may only lower an AI-scored area, by one level, and must give a reason. Judge-measured scores (tests, mutants, diffs) can't be touched.
- **Anti-fluff linter:** generic praise and vague advice are removed from comments, fixes, strengths and weaknesses. Each round type gets original few-shot examples of grounded feedback.
- **Facts from code:**
  - a **complexity check** (what you said vs the reference solution vs the timed worst-case test);
  - **reference answers only from verified content** (the problem bank's reference approach, lesson answers), so AI-written "strong answers" are no longer shown on new reports;
  - **drills must link to real practice items**.
- **Honest trends:** a change is shown only against the average of 3+ earlier rounds of the same type and difficulty.
- **"Was this feedback accurate?"** on every report, and **real interview outcome logging** on Progress (private to you).
- **Calibration set and `npm run eval:reports`:** 40 original synthetic interviews across every level and round type, scored by the real evaluator. Results go to `docs/evals/`, with targets of ≥70% exact, ≥95% within one level and ≤10% over-scoring.
- OpenRouter fallback model switched to Gemma 4 31B (free); the free Llama 3.3 70B listing was retired.
- Migration 0019.

## 0.17.0 — 2026-12-02 · AI-assisted coding round (Phase G)
- **AI-assisted repo round** (`/ai-round`): you get a small Flask app with planted regressions, a ticket and failing tests, and 60 minutes to fix it.
  - **Workspace:** file tree, editor, diff against the original, a timer kept on the server, and autosave. A second tab opens read-only, and the round auto-submits when time runs out.
  - **Visible tests** run in your browser, using Pyodide with our own Flask wheels; nothing is fetched from PyPI.
  - **Official grading** runs on the free Judge0 with the pack's **original** tests plus 43 hidden tests, which never reach the browser. Edited tests are restored, and printed fake results are ignored.
- **AI-ON (hint only) or AI-OFF.** The assistant sees only the README, the ticket, the visible tests and the open file.
  - Its rules are enforced in code: code blocks over 3 lines and diffs are blocked, hidden test names are scrubbed, and invented `file:line` citations are flagged.
  - Instructions planted in repo files are treated as data and pointed out to you.
- **Score** = 60% visible tests + 30% hidden tests + 10% process. The process score is rule-based from the event log: running the full suite, reading the tests first, not getting stuck for 15+ minutes, checking what the assistant said, not repeating the same failing run. The verdict follows fixed rules. The report shows per-bug results, hidden-test categories (never names), and how you used the assistant.
- **DSA with an AI copilot:** the copilot sometimes gives subtly wrong code on purpose (never in its first code answer, at most one in every three), and every flaw has a CI-proven failing test. The report shows which flaws you kept and whether you tested afterwards.
- **AI-use behavioural round.**
- **AI-ON / AI-OFF badge** on every interview, with a reminder that real interviews usually forbid AI unless the invite allows it.
- **CI gates:** every pack's `verify_matrix.py` must print ALL GOOD, candidate folders can't contain hidden material, and the generated modules must be current.
- Migration 0018.

## 0.16.0 — 2026-12-02 · DSA formats and a 350-problem bank (Phase F)
- **Two-problem round** (45–60 min): press "Next problem" to move on. The server records when you did, so the report's time split, per-problem phases and results come from its clock and from the judge.
- **Debugging round:** a nearly-correct JavaScript solution with 2–3 planted bugs (off-by-one, wrong comparison, wrong base case, missing modulo, wrong update or initial value).
  - A bug counts as fixed when every test it breaks passes in your final submission.
  - It counts as explained only when your own words describe it (the quote is checked).
  - The "Fixes" score comes from tests, not from the AI.
- **Write-the-tests round:** write test cases (`[args] => expected`) for a correct implementation. Your tests run as data against our reference and its bug variants, never as code. The score is how many planted bugs they catch, and the report shows which ones you missed.
- 16 problems prepared for the debugging and write-the-tests rounds. CI proves each reference passes every test and that every planted bug is caught by at least one.
- **Bank 246 → 350:** 104 follow-up variants, each linked to its parent with its own tests. Interviewers can ask a real follow-up once your solution works.
- **Patterns and prerequisites** on every problem, plus a **12-week path** (`/dsa/path`) from Easy to Hard with one round format to try each week.
- Migration 0017 (new round kinds, a `format` column, a `switch` event).

## 0.15.0 — 2026-12-02 · Behavioural rounds and loops (Phase E)
- **Story bank** (`/stories`): write 8–10 STAR stories in a guided form, with metrics.
  - Each story is mapped to Amazon's 16 Leadership Principles, the themes Google describes as "Googleyness", and your target companies' public values. A theme counts only when the AI quotes the story and the quote is really there.
  - A coverage view shows the gaps.
  - **2-minute retell drill:** the STAR parts you recalled are checked against quotes. Time, numbers recalled and "I" vs "we" are computed in code.
- **New rounds:**
  - **Bar raiser:** digs into one story until the specifics run out. Scored on specificity, ownership and consistency under drilling.
  - **Hiring manager:** a project deep dive, "design your own feature", and motivation.
  - **Values round:** one per company. Your stories feed the interviewer's context.
- **Loop simulator** (`/loops`):
  - Each loop chains a company's rounds, with elimination after each round; you can also choose to practise every round.
  - **Debrief:** one decision computed in code from every round's verdict and verified evidence. The bar raiser can veto, and the debrief lists what the loop couldn't measure.
- **40 company presets** (up from 25). Each lists its rounds, official links we checked load (or says when none could be verified) and a last-verified month.
- Generic coding OA and services-style assessment presets.
- Migration 0016 (`stories`, `loops`, new round kinds).

## 0.14.0 — 2026-12-02 · Online assessments and aptitude (Phase D)
- **Exam mode** (`/oa`): each section has its own hard timer and auto-submits when time runs out. Timers live on the server, so closing the tab doesn't pause them. There's no AI anywhere in an assessment, pasting into the editor is turned off, and an optional full-screen button is available. A tab-switch counter is shown only to you. Coding is scored by the share of hidden tests your best submission passes, with no negative marking.
- **Presets**, labelled as approximate style practice with a last-reviewed month: Amazon-style (2 problems in 70 min + work style), Uber-style (4 in ~75), Flipkart-style (3 in 90), Swiggy-style (coding + CS MCQ), Goldman-style (aptitude + coding).
- **NQT-style sectional mock:** three Foundation sections (numerical, verbal, reasoning) with their own timers, then Advanced aptitude and 3 coding problems in 90 minutes. The pattern is a config block, so it can be updated each season.
- **40 OA-style coding problems** with longer story statements (bank 206 → 246), each with hints, a reference and hidden tests.
- **Aptitude engine:** 29 templates (numerical, reasoning, verbal) with worked solutions and fresh numbers every time. CI checks every template over 1,000 seeds.
- **Work-style practice:** 60 original scenarios mapped to Amazon's 16 public Leadership Principles, with the reasoning shown. They are not real assessment items.
- **Results:** per section you get score, accuracy, speed, a topic breakdown and an answer review with worked solutions, plus your trend on the preset. The weakest topics are added to your study plan. Nothing here claims to show real cut-offs.
- Migration 0015 (`oa_attempts`).

## 0.13.1 — 2026-12-02 · Everything live for everyone
- All content (24 design cases → 45 with LLD, primers, drills, the estimation trainer, machine coding problems, LLD lessons, lessons, SQL, predict-the-output, track quizzes) now ships **live for every user**. New content in later phases ships live too. `/review` remains for admins to pull an item back and to resolve user reports.

## 0.13.0 — 2026-12-02 · CS fundamentals v2 (Phase C)
- **Lessons:** 93 short pages — OS, DBMS, networks and OOP (12 each), plus Java (12), Spring Boot (5), JavaScript (8), Python (6), C++ (6) and backend & web basics (8). Each has the concept, a small diagram, a 30-second interview answer, three likely follow-ups and the traps.
- **Explain it (150 prompts):** type or speak a short answer; it's graded on 3–8 key points. The AI may only credit a point by quoting your answer, the quote is checked in code, and the score is computed in code. Missed points become revision cards.
- **SQL lab (100 questions):** five seeded databases running as Postgres in your browser (PGlite in a worker, loaded from jsDelivr). Your result set is compared with a reference query's (any correct query passes); every query runs inside a rolled-back transaction. Joins, GROUP BY/HAVING, nth-highest, duplicates, window functions, CTEs, correlated subqueries, dates and NULL traps, each with an indexing follow-up. CI runs every reference.
- **Predict the output (100):** 25 snippets each in Java, JavaScript, Python and C++; every expected output was verified by running the code, answers are checked on the server.
- **MCQs 100 → 250:** six new quiz topics (Java, JavaScript, Python, C++, Spring Boot, backend).
- **CS fundamentals interview:** questions come from the approved lesson bank (2 each from OS/DBMS/networks/OOP plus your language track); the report shows key points covered per question with your quotes, and misses become cards.
- Also: sign-out on every signed-in page and Unicode-safe names; releases now deploy only committed code.

## 0.12.0 — 2026-11-28 · Machine coding round and LLD lab (Phase B)
- **Machine coding round** (110 min = 90 build + 20 review, or 60): build a working multi-file command-line app in Java, Python, JavaScript or C++. Requirements panel, file tree with tabs, custom runs and a Submit against hidden tests (the sample plus core tests, and the extension tests once revealed). The interviewer acts as the product owner during the build and reviews your frozen code afterwards.
- **Server clock:** at two-thirds of the build the server snapshots your saved files (a server-only column) and reveals one new requirement; at the end of the build the code is frozen for the review.
- **Measured, not judged:** completeness = core tests passed on the final submit; extensibility = the extension's tests plus how many existing lines changed since the snapshot (thresholds published in the report); static code facts (types, longest method, repeated blocks, public methods that never check their inputs, unsynchronised shared state when concurrency matters). Concurrency is only scored for problems that need it.
- **15 original problems** with multi-file Java references; expected outputs come from the references and CI re-runs them against a local JDK. Runs use Judge0's free multi-file mode with JDK 17, Python 3.12, Node 22 and GCC 14 (one submission per run of all tests).
- **LLD lab:** SOLID with before/after Java, class-diagram basics, ten patterns with when an interviewer expects them, and a Java concurrency primer. **LLD cases 4 → 25**, twelve of them sharing their statement with a machine coding problem ("Build it").
- New content ships as draft behind `/review`. Migration 0014.

## 0.11.0 — 2026-11-28 · System design v2 (Phase A of the hiring-standard plan)
**Content gate (every phase from now on)**
- One content schema (id, version, type, difficulty, tags, status draft|reviewed|live). Only live items reach users; admins (`ADMIN_EMAILS`, confirmed email) see everything else marked Preview. `/review` shows each item's automated checks (the same ones CI runs), open reports and status controls; failing checks can't go live; an edit bumps the version and needs review again (migrations 0010, 0012).
- "Report a problem" on content. Reports from three confirmed accounts at least 7 days old hide an item until an admin resolves them, so throwaway accounts can't take content down.

**The round**
- Excalidraw whiteboard in HLD and LLD rooms, read by the interviewer: each answer carries the board as compact text (boxes → nodes, labelled arrows → edges, stable `[n:…]`/`[e:…]` ids), stored server-side with the turn (migration 0011). Autosaved for reloads. Fonts are self-hosted so the CSP stays strict. The answer box sits inside the whiteboard panel.
- Time-boxed phases driven by the server: requirements 5 → estimates 5 → API & data 5 → high-level 10 → deep dive 15 → curveball 5 → wrap-up (scaled to the round length). The interviewer acts as PM (numbers only when asked), is told to steer on after an overrun, and introduces one scheduled curveball per round (migration 0013: `design_case`, design phases).
- HLD rubric v2: requirements, estimation, API & data model, architecture (core), deep dive (core), scaling & reliability, trade-offs, operations, communication — each with SDE-1 and SDE-2+ anchor sets chosen by difficulty.
- Report: checklist coverage score (an item counts only with a verified quote or a whiteboard element the candidate actually drew; no score is shown if the coverage step failed), red flags computed in code (components before requirements, no numbers, technology without a reason), curveball, phases reached and the final board. Score deltas only compare reports on the same rubric.

**The lab**
- 24 cases (12 new, shipped as draft: unique IDs, KV store, message queue, job scheduler, typeahead, web crawler, Instagram, collaborative editor, YouTube, UPI-style payments, flash sale, food delivery). Every case has SDE-1/SDE-2 variants, a weighted must-cover checklist, 3 curveballs, 5 common mistakes and a reference diagram; the reference unlocks after an attempt.
- 25 building-block primers with a 30-second answer and three server-graded check questions.
- Estimation trainer: seeded drills graded in code with worked steps, plus a latency/powers-of-two card.
- Design fundamentals drill: 5 scenario questions in 15 minutes, graded on key points that must be quoted from your answer; misses become revision cards.

## 0.10.0 — 2026-11-25 · Live feel, integrity, and a 206-problem bank
**Live interviews**
- Interviewer replies stream over SSE (`delta` events, then `done` with metadata and timing); speech starts at the first finished sentence.
- Live AI budget for turns: fast providers first (Groq gpt-oss with low reasoning effort), 8 s per attempt, 15 s total, then an honest error instead of a long hang.
- Database calls in a turn run in parallel batches, and the app now runs in Vercel's Mumbai region (`bom1`) next to Supabase (ap-south-1). Measured database round trip: 230–690 ms from `iad1` → 17–55 ms from `bom1` (`/api/health?db=1`).
- Proactive interviewer in DSA rounds: after 90 s without editor activity, a failed Run/Submit, or a large paste, the interviewer checks in. Mock mode asks a probing question, never a hint; at most one nudge per 2 minutes; nudges count toward the daily AI limit.
- Voice: Silero VAD (model-based pause detection, runs on the device) with the energy VAD as fallback, plus a noisy-room setting. Speech-to-text can now run on the device (Whisper tiny.en on CPU, base.en with WebGPU) in addition to the browser and the optional Groq Whisper. Kokoro always uses the smaller q8 model.
- Instant feedback: when you end, a 3-sentence spoken summary arrives first, while the full report is built in the background with real progress stages. If the one-shot evaluation fails, a chunked evaluation (two categories per call) runs instead; a category that still fails stays unscored.

**Integrity and security**
- Interview transcripts (`interview_turns`) are server-only writes (migration 0009). Covered by an E2E test that tries a forged write with a real session.
- Content-Security-Policy with per-request nonces, first report-only and now enforced (no violations seen). The JS runner uses a blob worker per run instead of `new Function`, and zod runs in jitless mode, so `unsafe-eval` isn't needed. Violations go to `/api/csp-report`.
- Task XP counts only for platform-created tasks (migration 0007 `study_tasks.source`), so typing your own tasks can't farm XP.
- Keep-alive: a GitHub Action calls a harmless `ping()` RPC (migration 0008) every 3 days so the free Supabase project isn't paused.
- GitHub repo analysis uses 3 API calls plus raw file reads, a 24 h shared cache, and a clear message when GitHub's free limit is hit.

**Content**
- Problem bank: 79 → 206 problems (56 Easy / 110 Medium / 40 Hard), written for Interview OS. New topics include queue, trie, bit manipulation, union-find, prefix sums, math, knapsack/DP variants, heaps and topological sort. Each problem has hints, approach notes, a reference solution, seeded hidden tests, and (where brute force is a factor of n slower) a timed stress test. New validators for problems with several valid answers (alien dictionary, sudoku, reorganise string).
- CS fundamentals: 60 → 100 questions. Quiz options are shown in a random order, so answers can't be guessed by position.
- System design lab: a reference architecture or class diagram for every case, and an in-browser sketchpad (pen, box, eraser, PNG export) saved on your device only.

## 0.9.0 — 2026-11-25 · Learning modules: every sidebar item is live
- DSA academy (`/dsa`): problem browser with topic/difficulty/status filters and search, problem pages with your submission history, 13 original pattern guides linked to bank problems by tag, "mark as studied".
- CS fundamentals (`/fundamentals`): 60 original MCQs across OS, DBMS, networks and OOP; answer key server-only, graded by a server action, stored in `quiz_attempts`; explanations on the result page; every miss becomes a flashcard.
- Revision (`/revision`): SM-2 spaced repetition (`lib/learn/sm2.ts`); review session with Again/Hard/Good/Easy; add your own cards; import missed concepts from interview reports.
- Study planner (`/planner`): deterministic weekly plan (`lib/learn/planner.ts`) from weak report areas, unsolved problems, weakest patterns, quiz accuracy, due cards and round variety, within your daily budget and deadline; overdue list; add/complete/delete tasks.
- System design lab (`/system-design`): HLD and LLD frameworks plus 12 case studies with collapsible reference sections; "Practise this with Nisha" starts a round focused on that case (migration 0006 adds `mock_interviews.topic`).
- Project deep-dive (`/projects`): add projects, read a public GitHub repo through the REST API (metadata, file list, README, up to two manifests — listed on the page), AI summary and likely questions (rules-based fallback without AI), and a deep-dive round focused on that project (`mock_interviews.project_id`). Analysis columns are server-only writes.

## 0.8.0 — 2026-11-25 · Company styles, interviewers, next steps, notifications, public profiles
- Security: interview status/report/score and judge submissions are server-only writes (migration 0005, column grants); users could previously have set them through the Data API with their own session. TRUNCATE/REFERENCES/TRIGGER revoked from API roles. Covered by an E2E test that tries the forged writes with a real user session.
- Company style map for 25 companies with a clear "style practice — not actual company questions" label; it steers the interviewer prompt and favours matching DSA topics. New Company styles page.
- Interviewers are original characters (Meera, Priya, Arjun, Ishaan, Sam, Kavya, Rohan, Nisha, Vikram) with generated SVG avatars and tiers: Warm-up, Standard, Tough, Bar raiser.
- Suggested difficulty per round from your latest verdicts (published rules); report "What next": Retry, Next harder (with a harder related problem for DSA), Different round. Setup accepts `difficulty`, `persona`, `company`, `problem` parameters.
- Emoji rating (1–5 + optional note) on reports.
- Paste detection in typed answers (80+ characters), flagged in the report without affecting scores.
- In-app notifications (bell): reports ready or needing a retry, tasks due, streak at risk, XP decay, new achievements; mark all read. No email or push.
- Opt-in public profile at `/u/:handle`: rank, XP, streak, achievements, solved/interview counts, optional scores; never resume, transcripts, code or email; not indexed.
- Resume checks: bullet length and date consistency/order/validity.

## 0.7.0 — 2026-11-25 · Voice v2
- On-device voice activity detection (`lib/voice/vad.ts`): adaptive noise floor, hysteresis, ignores clicks; a stricter mode while the interviewer talks so speaker echo doesn't count.
- Auto-send after you stop talking, with a visible 1.5 s countdown you can cancel by talking or pressing "Don't send"; adjustable pause length (0.8–3 s).
- Barge-in: while the interviewer speaks the mic only monitors (nothing recorded or transcribed); speaking up stops the voice and starts listening.
- Interviewer speech is streamed sentence by sentence (`lib/voice/sentences.ts`), so it starts sooner and stops cleanly.
- Optional natural voice: Kokoro-82M running entirely in the browser (module worker, WebGPU when available, otherwise WASM; ~90 MB one-time download), with automatic fallback to the browser voice.
- Optional Whisper speech-to-text via Groq's free tier, only when `GROQ_API_KEY` is configured (`/api/voice/stt`; counts toward the daily AI limit). Otherwise the engine is shown as unavailable, not hidden.
- Latency readout in the room (speech-to-text, interviewer reply, time to first spoken word), measured on the device.
- Mic check page: device picker, live level and noise floor with advice, pause detection indicator, 5 s record and playback (stays in the tab), recognition test, both voices with timing.
- Fix: dialogs now get unique title ids, so a second dialog on the page announces the right name.

## 0.6.0 — 2026-11-25 · Progress, tiers and achievements
- XP computed on the fly from recorded activity (no stored, editable XP number), `lib/progress/xp.ts`: interview = score × difficulty multiplier (needs 3+ answers); problems Easy 20 / Medium 40 / Hard 80 on the first accepted solve, ×0.5 with 2+ hints, +10 for a first-try accept; tasks +10 (max 30/day); streak +5 × min(streak, 10) per active day. Days use IST.
- Levels at 150·k^1.6 XP; 7 tiers (Intern → Junior → SDE-1 → SDE-2 → Senior → Staff → Principal) × divisions III–I, with original hexagon emblems and taglines (Gen-Z or neutral, following the Vibe setting).
- Decay: −1%/day after 7 inactive days, never below the tier floor; shown honestly with the amount.
- 18 achievements with the date each was earned and progress bars for locked ones; personal bests (best score per round, fastest solve per difficulty, longest streak, best day); weekly recap vs the previous week; 30-day XP chart; recent XP ledger with the reason for every point.
- Mistake notebook: concepts missed across reports (counted), every important mistake linked to its report, and problems attempted but not yet solved (with Retry).
- Dashboard rank strip; report header shows the XP an interview earned; one-time level/rank/achievement celebration on the progress page (respects reduced motion).

## 0.5.0 — 2026-11-25 · Report v2: evidence-based verdict
- Anchored 1–4 rubric: every category of every round has written meanings for 1, 2, 3 and 4 (`lib/interview/rubric.ts`); the report shows what your score means and what each level requires. Core categories per round count double.
- Deterministic verdict (`lib/interview/verdict.ts`): weighted mean → No Hire / Lean No / Lean Hire / Hire / Strong Hire at fixed thresholds, then caps that only lower it (a 1 in a core category, any 1, failing or too-slow code, unverified code, 2–3 hints). Every step is shown. Too little evidence (under 3 answers, under half the categories scored, no core category) gives no verdict instead of a guess. The AI never picks the verdict.
- Coding rounds: Correctness is scored from the judge, not the AI.
- Evidence quotes carry the time you said them (mm:ss), and are still discarded if they aren't in your transcript.
- Objective metrics computed from timestamps (`lib/interview/metrics.ts`): duration, talk share, median reply time, questions asked; for coding, first run, first submit, accepted-at, runs before acceptance.
- The one thing to fix (your lowest-scored category, ties broken by core weight) with a concrete action; 3 drills, which become your study-plan tasks.
- Annotated final code: the evaluator must quote the line it comments on; notes whose quote isn't in your code are discarded.
- "Practise next": two related problems (same topics, one step harder, unsolved) that open the setup with the problem pre-selected; "Retry this problem".
- Interview list shows the verdict. Older (v1, 1–5) reports still display as they were, without a retro-fitted verdict, and score deltas only compare reports on the same scale.

## 0.4.1 — 2026-11-25 · DSA round: lists, trees, slow-solution detection
- Linked lists and binary trees: new `ListNode` / `TreeNode` value types in all four harnesses (JSON arrays in, real nodes for the solution, arrays out; cycle-safe), node classes predefined and shown above the starter. 20 new problems (79 total).
- Timed stress tests: 22 problems end Submit with one large worst-case input. Each call is timed inside the harness; a correct but slow answer is "Too slow" (status `time_limit`) with an explanation, and a judge timeout that only the stress input missed is reported as a complexity problem. Calibrated on Judge0 CE (brute force flagged in all four languages; optimal 0.4–370 ms vs 1–5 s budgets).
- Python Run never waits for Pyodide: it starts downloading on the setup page, Run falls back to the judge until it's ready, a "Py loading / Py ready" indicator shows the state, and the worker reloads immediately after a timeout.
- User guide (PDF) has a new chapter on the DSA round.

## 0.4.0 — 2026-11-25 · DSA live-coding round
- New "DSA & live coding" round: resizable problem | editor | interviewer layout (tabs on mobile), focus mode by default.
- CodeMirror 6 editor for Python, JavaScript, C++ and Java: starter code per signature, per-language autosave (browser + server), reset, Ctrl/⌘+' Run, Ctrl/⌘+Shift+Enter Submit.
- 59 problems with original statements, typed signatures, 3 graded hints each, and seeded hidden tests whose expected outputs come from reference solutions.
- Code execution: Python (Pyodide) and JavaScript run the examples in a browser Web Worker; C++/Java runs and every Submit use Judge0 (public CE by default, `JUDGE0_URL` for self-hosted). One process runs all tests, per-test verdicts, first failing hidden test revealed, compiler/runtime line numbers mapped to your code.
- Code-aware interviewer: sees your code, the diff since your last message, run/submit results, pastes, idle stretches, language switches and hints.
- Server-side phase machine: intro → clarify → brute force → optimise → code → test → complexity → wrap-up (deterministic signals + the model's suggestion; forward only).
- Practice mode: 3 pre-written graded hints per problem (no AI call), logged. Mock mode: no hints.
- Report: objective coding facts (judge result, runs, hints, pastes, phases reached, optimal approach, final code).
- Migration 0004 (interview_events with append-only RLS, phase/problem/workspace columns, submission results); per-user judge limit (`JUDGE_DAILY_LIMIT`, default 80/day) and a 4 s cooldown.

## 0.3.0 — 2026-11-25 · Neon-retro redesign
- Design tokens (Neon / High contrast), component kit and /design page; new landing; grouped "coming soon" sidebar; 3-step interview setup; focus mode and keyboard shortcuts in the room; skeleton/error states; WCAG AA contrast test; Lighthouse 97/100/100.

## 0.2.0 — 2026-11-25 · Resume intelligence + mock interviews
- Resume upload (PDF/DOCX ≤5 MB, content-sniffed), private storage, signed downloads, deletion.
- Deterministic resume score with per-check explanation; unsupported-skill and missing-keyword detection.
- AI claim analysis with verbatim-quote verification; bullet rewrites that use placeholders instead of invented numbers.
- Mock interview studio: personas, rounds, difficulties, practice/mock modes, browser voice, code panel.
- Evaluation: rubric per round, evidence quotes verified against transcript, deterministic overall score, per-question feedback, communication stats, priorities → study tasks.
- Dashboard: today's tasks, data-driven next step, resume score, recent interviews.
- Fixes: forms kept user input after errors; specific rate-limit messages; per-provider model fallback (Gemini overloaded → lite).
- Migrations 0002 (service_role grants), 0003 (interview mode/input_mode, evaluating states).

## 0.1.0 — 2026-11-25 · Phase 0 + Phase 1
- Architecture decisions, risk register, full schema with RLS and private storage.
- Auth: sign up, sign in, sign out, email confirmation, password reset.
- Onboarding → preparation profile; editable in Settings.
- Dashboard backed by real data (empty states, no fabricated scores).
- Privacy: AI resume consent toggle; account + file deletion.
- AI provider adapter (Gemini/Groq/OpenRouter-free/Ollama) with fallback, JSON validation, quotas.
- Landing, Privacy Policy, Terms, health endpoint, security headers.
