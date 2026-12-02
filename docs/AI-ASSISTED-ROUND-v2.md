# AI-assisted round v2 — more stacks, more packs, DSA flaws, edge cases

Put this at `docs/AI-ASSISTED-ROUND-v2.md`, `packs/` at `challenges/`, `flaws/` at `challenges/_flaws/`, `tools/verify_pack.py` at `scripts/`.
Labels: **[REPORTED]** candidate reports · **[OFFICIAL]** company/vendor statement · **[DESIGN]** my decision · **[VERIFIED]** I ran it.

## 0. What changed from v1
| | v1 (live now) | v2 (this bundle) |
|---|---|---|
| Stacks | Python/Flask | + **Node.js**, + **Java (Spring-shaped, plain JDK)**; Django and C++ specified, not built |
| Packs | 1 | **3 verified** (bookshelf-flask, orders-node, wallet-java) + a catalogue of 18 more to generate |
| Verifier | Flask-only script | **One language-agnostic gate** (`tools/verify_pack.py`) + JSON runner contract |
| DSA flaws | 13 described | **28 verified** across Python (14), JS (6), Java (5), C++ (3) |
| Formats | bug-fix | + feature-build, code-review, perf-fix, frontend, SQL (spec) |

## 1. Why these stacks (sources)
- [REPORTED] Amazon: you commit to a stack before seeing code and can't switch; reported options Node.js, Python with Django (also Flask), Java Spring Boot, and C++ in some reports.
- [OFFICIAL] HackerRank (the platform reported for Amazon's OA) runs Code Repository questions in Spring Boot, Angular, MongoDB, Flask, React and Node.js, on VS Code with a debugger. Its AI assistant covers coding, front-end, back-end, full-stack and code-repo questions.
- [OFFICIAL] HackerRank's April 2026 release added an **unguarded** assistant mode and AI-assisted creation of bug-fix and feature-build repo questions. So the "guarded hint-only" mode is not the only one candidates meet: v2 adds an **UNGUARDED** mode (§4).
- [REPORTED] Candidates who picked a framework they didn't use daily lost most of the hour to it. **Product rule [DESIGN]:** the stack picker shows "Pick the stack you can debug without docs", plus your past minutes-per-bug for each stack.

## 2. The pack contract (all languages) — [VERIFIED]
```
packs/<slug>/
  meta.json      {"slug","title","stack","minutes","run":[argv...], "judge0":{...}}
  bugs.json      [{"id","file","old","new","symptom","inTicket"}]   # each bug = one exact text swap
  reference/     correct project + its runner (run_tests.py | run_tests.js | run.sh + runner/TestRunner.java)
  tests/visible/ tests the candidate sees
  tests/hidden/  tests the candidate never sees
  README.md      the API contract (source of truth)
  TICKET.md      symptoms; at least one bug is NOT in the ticket
```
**Runner contract:** prints one line `@@RESULTS@@{"results":[{"id":"visible::<name>"|"hidden::<name>","pass":bool}]}`. It honours `SEED` (shuffle) and `ONLY` (one test). The exit code is ignored. A compile error or crash prints an empty result list, so everything counts as failed, never as "server error".

**Gate** (`python tools/verify_pack.py packs/<slug>` must print ALL GOOD) checks:
1. Reference passes 100 % of visible and hidden tests.
2. There is exactly one visible test per bug, and the all-bugs build fails exactly that many.
3. Each bug alone breaks exactly one visible test, and no visible test is shared by two bugs.
4. Fixing any single bug raises the visible score by exactly 1, so partial credit is honest.
5. Every bug anchor occurs exactly once, so overlapping bugs are rejected. This caught a real overlap in wallet-java.
6. The suite passes in 3 shuffled orders, is deterministic across 2 runs, and sampled tests pass when run alone.
7. At least one bug is README-only (not in the ticket).

`python tools/verify_pack.py candidate packs/<slug> out/` generates the candidate view and asserts it contains no hidden tests, `bugs.json` or `meta.json`.

The gate caught these flaws in my own drafts, and each was fixed:
- a test shared by two Flask bugs;
- a Node float bug that "rounded itself" back to the right answer;
- a Node fixture price that the float bug broke in three unrelated tests;
- overlapping Java bug anchors;
- a Java 404 bug that also broke the transfer test;
- a wrong expected value in a hidden test.

Nothing should ship without this gate.

## 3. Verified packs in this bundle
| Pack | Stack | Visible / hidden | Planted bugs (one visible test each) |
|---|---|---|---|
| bookshelf-flask | Python Flask | 7 / 43 | validation 500, missing 404, mutation on a copy (not saved), ISBN not normalised for duplicate check, case-sensitive search, sort direction swapped (README-only), wrong route |
| orders-node | Node, zero-dep Express-shaped router | 7 / 56 | 200 vs **201**, **float money** (rupees→cents), **mass assignment** (`...body` overrides status/owner/total), **IDOR** (other user's order readable), pagination offset `page*limit`, cancel-twice allowed (README-only), date range excludes the last day |
| wallet-java | Java 17, controller→service→repository | 7 / 18 | missing 404 (NPE→500), **`Long ==` identity** (self-transfer check fails for ids > 127), **`BigDecimal.equals(ZERO)`** lets "0.00" through, overdraft `<=` blocks exact-balance transfer, **idempotency key ignored** (double charge), **non-atomic** debit before destination lookup (money vanishes), sub-paisa scale check missing (README-only) |

The hidden tests cover:
- auth on every route (missing, blank and whitespace user);
- type confusion (`"2"`, `1.5`, `true`, `null`, `NaN`-ish, doubles for money);
- bounds (0, -1, max, max+1, 1e12);
- tie-breaking, every-item-once pagination and pages past the end;
- UTC day boundaries, leap day and impossible dates (2026-02-30);
- idempotency with the same amount in a different scale ("10" vs "10.00") and same key with a different body (422);
- retrying after a failed request;
- **concurrency** (400 threaded transfers must conserve money and never go negative);
- no stack traces in error bodies, and case-insensitive header names.

## 4. Assistant modes (v2 adds UNGUARDED)
| Mode | Who uses it | Behaviour |
|---|---|---|
| OFF | Amazon classic DSA part, most loops | no assistant |
| HINT-ONLY (v1) | Amazon-like OA [REPORTED] | explains and navigates, no fix; code blocks over 3 lines and diffs filtered |
| UNGUARDED [DESIGN, mirrors HackerRank's new mode] | Meta/Canva/Shopify-style practice | writes code freely; **planted flaws on schedule** (§6); grading weights verification |
| REVIEWER [DESIGN] | code-review format (§5) | AI proposes a PR, you review it |

## 5. New round formats (all use the same pack contract)
1. **Bug-fix** (v1, now in 3 stacks).
2. **Feature-build:** reference has the feature; `bugs.json` swaps its body for a stub that throws "not implemented". Visible tests cover the happy path, and hidden tests cover the contract edges. Examples: rate-limit `/login` to 5 per minute per user; add `?status=` filter plus cursor pagination; add a refund endpoint with partial refunds that never exceed the paid amount.
3. **Code review with AI:** you get a diff written "by the AI" with 3–5 planted issues (security, concurrency, missing test, wrong status code, N+1). You leave line comments, which are graded against `issues.json` by file and line range plus category. False positives cost half a point. "Approve" with an open critical issue fails the round.
4. **Perf-fix:** correct but slow (N+1 loop, O(n²) dedupe, regex in a hot loop, missing index in SQL). Hidden tests have time budgets measured *relative to the reference* (≤ 3× reference time) so slow hosts don't flake.
5. **Frontend (React) [SPEC ONLY]:** jsdom and React need npm deps and a bundler. Plan it as a Pyodide-free path: esbuild-wasm in a Worker plus jsdom-lite or Testing Library in a Worker. Spike it before promising it. Bugs: stale closure in `useEffect`, missing `key`, uncontrolled→controlled warning, double-submit, unescaped HTML via `dangerouslySetInnerHTML`.
6. **SQL repo [SPEC]:** PGlite (already planned for the SQL lab) plus a tiny Express-shaped handler. Bugs: `WHERE x = NULL`, `LEFT JOIN` turned inner by a `WHERE` on the right table, `COUNT(col)` vs `COUNT(*)`, missing `ORDER BY` with `LIMIT`, an injectable string concat.

## 6. DSA with AI — verified flaw library (28)
Gate (`flaws/verify_flaws.py`, `node flaws/js_flaws.js`, `java JavaFlaws`, `./cpp_flaws`): **the correct code passes everything; the flawed code passes the sample (so it looks right) and fails at least one edge case.** All print ALL GOOD.

The gate rejected three of my own Python flaws until fixed:
- a BFS "TLE" that wasn't slow;
- a sliding-window flaw that failed its own sample;
- a recursion flaw that never got deep.

| Language | Flaws |
|---|---|
| Python | binary-search off-by-one · merge intervals `<` (touching) · merge intervals missing `max` (containment) · BFS visited-on-pop (TLE) · Dijkstra with negative edges · mutable default arg · `[[0]*m]*n` aliasing · 3-sum duplicates · sliding-window counter never deletes zero keys · recursion depth 1e5 · `most_common` tie order · Kadane all-negative/empty · `//` floors negatives · "O(n)" claim that is O(n²) |
| JavaScript | default `sort()` is lexicographic · Number above 2^53 · `Array(n).fill([])` aliasing · `Math.max(...1e6)` RangeError · integer-like object keys reorder · `0.1+0.2` money compare |
| Java | `Integer ==` outside -128..127 · `(lo+hi)/2` overflow · `int` sum overflow · `String ==` · `List<Integer>.remove(int)` removes by index |
| C++ | `v.size()-1` unsigned underflow on empty · `int` product overflow · `map[]` inserts on read |

Scheduling rules [DESIGN]:
- never in the copilot's first code answer;
- at most one flaw per three code answers;
- a flaw is picked only for the user's chosen language and the problem's family;
- the flaw text stays inside a plausible, confident explanation.

Report: whether each flaw was emitted, kept in your final code, exposed by a test you ran, or caught and explained.

## 7. Edge-case catalogue additions for v2 (numbering continues from v1's 61)
**Multi-language runner**
62. A compile error (Java/C++/TS) gives an empty result set and shows the compiler message mapped to file:line in the editor. It is not "500".
63. JVM cold start (~1–2 s) and `javac` are excluded from the per-test timeout; the 30 s budget covers compile + run. Show "compiling…".
64. Judge0 single-file languages: the bundler merges files (Java: non-public classes plus `Main`; JS: module-map shim for `require`). Alternatively use Judge0's multi-file mode with a zip, after confirming your Judge0 instance supports it. A golden test asserts that the bundled and unbundled pack give identical results.
65. Candidate adds a new file or class → included in the bundle; a file deleted by the candidate that the runner needs gives a clear error.
66. Candidate changes the runner (`run_tests.*`, `TestRunner.java`, `conftest.py`) → restored from the reference before official grading; the report says "infrastructure files restored".
67. Output that fakes the marker (`print("@@RESULTS@@...")` from app code) → the official grader uses a per-run random nonce in the marker (`@@RESULTS-<nonce>@@`) passed via env, so faked lines don't match.
68. Threads left running (Java executor not shut down, a Node `setInterval`) → hard kill at the budget; results already collected still count; the report says "process killed after N s".
69. Non-determinism: the gate runs each pack 2× with the same SEED and 3 different SEEDs. Any flake blocks the pack.
70. Locale and timezone: runners force `TZ=UTC`, `LANG=C.UTF-8`, and `-Duser.timezone=UTC -Dfile.encoding=UTF-8` for Java.
71. Large-number formatting: Java `BigDecimal.toPlainString()` (never `1E+3`); JS BigInt is serialised as a string.

**Stack choice and timing**
72. Stack is locked after Start (as reported for Amazon). Changing it means a new attempt; the old one is marked "abandoned", not scored.
73. Same pack in another stack must be a *different* pack (different domain), so you aren't replaying memorised answers.
74. Attempt cooldown: the same pack can't be retaken for 7 days unless "practice replay" is selected (not counted in progress).

**Assistant, UNGUARDED mode**
75. The assistant output contains code that calls the network, file system or `eval` → shown, but marked "would be blocked in sandbox".
76. The candidate pastes assistant code wholesale → logged as `paste` with a `source:"assistant"` flag. If it contains a planted flaw and fails hidden tests, the report names the flaw.
77. The assistant is asked for hidden tests or the reference → refused in every mode; the denylist includes hidden test *names* from all languages.
78. A language mismatch (assistant answers in Python for a Java pack) is regenerated once in the right language.

**Code review format**
79. Comment on a line outside the diff → allowed but not matched. Two comments on one issue → counted once. A comment without a category → the classifier guesses the category, and the guess is shown to you before scoring.
80. "Approve" with an open critical issue → automatic fail; "Request changes" with zero real issues → partial penalty.

**Content safety and integrity**
81. A pack ships only if the gate prints ALL GOOD *and* a grep confirms the candidate view has no `hidden`, `bugs.json`, `reference`, `meta.json` or solution comments ("FIX:", "BUG:").
82. Bug anchors must not leave tell-tale comments. Lint `bugs.json` "new" strings for words like bug, fix or TODO. (My wallet non-atomic bug adds an innocent-looking comment on purpose, the way real regressions look.)
83. Every hidden test asserts *behaviour*, not implementation (no checking function names or source text), so a different correct fix passes.

## 8. Pack catalogue to generate (18 more; rotate bug classes so no two packs share more than 2)
| # | Stack | Domain | Bug classes |
|---|---|---|---|
| 1 | Django (spike first: Django via micropip in Pyodide) | Library loans | QuerySet filter on wrong field, `get()` DoesNotExist→500, `auto_now` overwrite, missing `@transaction.atomic`, permission check on list but not detail |
| 2 | Flask | URL shortener | collision not retried, expiry `<` vs `<=`, open redirect, custom alias case-folding |
| 3 | Flask | Rate limiter | fixed window off-by-one, per-IP instead of per-user, reset never happens, header `Retry-After` wrong unit |
| 4 | Flask | Inventory | negative stock, lost update on concurrent decrement, SKU trailing spaces |
| 5 | Node | Auth-lite (JWT-shaped HMAC) | expiry unit seconds vs ms, `==` on signature (use constant-time), missing `alg` check, refresh reuse |
| 6 | Node | Booking slots | overlapping booking `<` vs `<=`, timezone offset (IST), double booking under two quick requests |
| 7 | Node | Search | regex injection from the query, unescaped `.` in filters, Unicode case folding (`ß`, Turkish i), empty query returns all vs none |
| 8 | Node | Webhooks | signature over parsed vs raw body, retries not idempotent, 2xx treated as only 200 |
| 9 | Java | UPI-like payment intents | state machine allows CREATED→SETTLED, `equals`/`hashCode` missing on a map key, `Optional.get()` without check, `LocalDate` vs `ZonedDateTime` |
| 10 | Java | Leaderboard | `Comparator` not consistent with equals (TreeSet drops ties), integer overflow in score sum, `ConcurrentModificationException` |
| 11 | Java | Cache | LRU evicts most-recent, TTL using `System.currentTimeMillis` vs injected clock, `HashMap` under threads |
| 12 | Java | CSV importer | off-by-one header, quoted commas, BOM, CRLF |
| 13 | C++ | Order book (single file) | `std::map` comparator direction, partial fill rounding, iterator invalidation on erase |
| 14 | Python | Feature-build: refunds | partial refunds can't exceed paid, idempotent, currency rounding |
| 15 | Node | Feature-build: cursor pagination | stable cursor under inserts, opaque cursor tamper → 400 |
| 16 | Java | Perf-fix: N+1 in report | time budget ≤ 3× reference |
| 17 | Any | Code review: AI-written PR | SQL concat, missing auth, swallowed exception, test that asserts nothing |
| 18 | SQL+Node | Reports | the 5 SQL bugs in §5.6 |

## 10. Honest limits
- Real Spring Boot (Maven, DI container, JUnit 5) and real Django can't run free in the browser or on single-file Judge0. The Java pack is *Spring-shaped* plain JDK; label it that way in the UI.
- Amazon's exact assistant, test weighting and scoring aren't public; everything about them is reported, not official.
- Browser-run practice scores can be tampered with; official scores come only from the server and Judge0 grader with a nonce.
