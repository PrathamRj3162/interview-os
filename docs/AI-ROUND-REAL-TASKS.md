# AI-assisted rounds: what candidates actually got (research, Dec 2026)

Labels: **[REPORTED]** candidate report (not official) · **[BUILT]** a challenge in `challenges/` that passes `scripts/verify_pack.py` · **[TODO]** not built yet.

## 1. Amazon OA: the repository task

### 1.1 Format [REPORTED]
- The coding section is 100 minutes: one DSA question (~40 min) plus one **code-repository question with an AI assistant** (~60 min). Then a 45-min work simulation and a 6-min work-style survey. The invite email says exactly this (LeetCode Discuss, Aug 2026).
- You pick the stack **before** you see the code and can't switch. Offered stacks: MERN/Node, Spring Boot, Django; C++ appears in some reports.
- **Usually 6 tests.** Outcomes reported: 0, 1, 2, 3, 4, 5 and 6 of 6. Passing 2/6 was shortlisted once; passing 6/6 was rejected once. Tests are not the only signal.
- **Where the bugs sit:** one report says 6 backend bugs, 4 in controllers, 1 in routes, 1 in middleware. Others: "a missing slash in a URL or a missing null check"; "bugs in paths, URLs and names; about 10 lines edited, 15 written". Fixes are a few lines each. **Finding them is the work.**
- **Assistant:** reads files, points to file and line, explains; usually won't write the fix. Variants reported:
  - it sees **only the selected file**;
  - it produces **bad diffs** that take time to revert;
  - it **errored on every message** for a whole attempt;
  - it said frontend bugs "weren't there" when they were.

### 1.2 Reported repos and bugs
| Domain | Reported bugs | Our challenge |
|---|---|---|
| **MovieDB: follow stars, notifications** (most common) | Admin add **and** launch paths: only one notified followers (fixing one path left a test red). Unread count counted the whole table, not the user. Edge: a user following several stars of one movie must get one notification. Variant: notify followers when an actor gets a new movie. | **[BUILT] `moviedb-node`** |
| **Password reset** | Code never generated; 30-second expiry not enforced; new password set on an object but never saved. A test file had undefined variables, so the suite wouldn't run until patched. | **[BUILT] `password-reset-flask`** |
| **Support-desk ticketing** (Django, intern OA) | New tickets not saved; replies not working. | **[BUILT] `tickets-java`** (plus role rules from the RBAC report) |
| **Spring Boot RBAC / security** | Not detailed (candidate passed 1/6). | covered in `tickets-java` (roles, customer isolation, admin-only assign) |
| **Car rental** | "My cars" page shows other people's cars. | same bug class as `orders-node` IDOR and `tickets-java` list leak |
| **Comment system** | Six tests, e.g. a comment with no message must be rejected; auth on comments. | [TODO] `comments-django-style` |
| **Movie review site** (Node + Express + Mongo) | Moderation and rate limiting across controllers, middleware and utilities. | [TODO] `reviews-node` (rate limiter + moderation) |
| **Wallet app** | Paths, URLs and names. | `wallet-java` (logic bugs) |
| **Category browser** (named on LeetCode) | Not detailed. | [TODO] |
| **C++ with JSON/JSONL data files** | "Find bugs so output matches the expected result." | [TODO] needs a C++ stack |
| **Front end + back end** (React) | One front-end bug plus several back-end bugs; 2/5 passed. | [TODO] React format (spike first) |
| **"Make one API endpoint work" / "fix a POST API"** | Single endpoint end to end. | every pack has one |
| **Feature build** | "Implemented some functionality"; "one feature's tests until they pass". | [TODO] feature-build format |

### 1.3 Environment traps candidates hit [REPORTED → TODO in the app]
1. **Tests pass alone, fail together** (shared state): "1 of 6: each passed alone, but only 1 passed in the full suite". Practice mode: one pack variant with a module-level store, where the visible test runs two apps.
2. **The suite won't even start** because a test helper file has undefined names or a syntax error; you must patch infrastructure first. Practice mode: a "broken harness" flag that plants one such error in a non-test helper, with the README saying helpers may be edited.
3. **Assistant outage:** every message errors. Practice mode: "AI fails at minute N".
4. **Assistant sees only the selected file** (already a `sees` policy option; expose it in the UI).
5. **Assistant confidently wrong:** in HINT mode, on schedule, it points to the wrong file once. The report shows whether you verified before editing.
6. **Small screen / time:** one candidate ran out of time on a small laptop screen. The workspace should show "≥ 1280 px recommended" and keep the test panel docked.
7. **Half-written debug line left in code:** a lint step in the report flags leftover `print` / `console.log` / `System.out` lines.

## 2. Meta / AI-native onsite rounds (different format)
[REPORTED] Checkpoints: fix failing tests → build from spec → extend → optimise. Reported problems:
- maze solver (BFS, directional gates, print the path);
- maximise unique characters across a set of words;
- 36-card game: three cards summing to 15;
- friend recommendations;
- kitchen / menu orders;
- scheduling steps across workers;
- in-memory DB with TTL, scan and backup;
- word-guessing game;
- blackjack aces (1 or 11);
- a library with holds.

Bugs named: aces fixed at 1, a **missing visited set** in graph traversal, off-by-one coordinates, string trimming at word boundaries, a math helper failing on negative inputs. Rounds include an assistant, and graders check its code for correctness before speed.

→ [TODO] `maze-checkpoints-python` (4 checkpoints, UNGUARDED assistant) and `inmem-db-checkpoints` (TTL/scan/backup).

## 3. The three new challenges [BUILT]
All pass `verify_pack.py` (one visible test per bug; fixing any one raises the score by exactly 1; order-independent; deterministic; leak-free candidate view). `pack_map.py --check` and `build-packs.mjs --check` are clean.

### moviedb-node: Node, layered over 15 files (routes → middleware → controllers → services → repositories → db)
| Bug | Where | Lesson |
|---|---|---|
| launch path doesn't notify (add path does) | controller | fix **every** path that does the same action |
| unread count = whole table | repository | per-user scoping |
| duplicate notifications when following 2+ stars | service | dedupe recipients |
| `new HttpError(403)` without `throw` | middleware | the error is created but never thrown |
| route registered as `"me/notifications/:id/read"` | routes | the reported "missing slash" |
| unfollow `filter` result never assigned | repository | an immutable op whose result is discarded |
| follow twice → 201 + duplicate row (README-only) | controller | read the README, not just the ticket |

The 49 hidden tests cover:
- 401 on all 8 routes × 4 bad users;
- 403 creates nothing;
- 14 invalid add-movie bodies;
- launch twice → 409 with no re-notify;
- following after the announcement still gets the launch;
- re-follow;
- same-timestamp ordering;
- other users' notifications return 404 and stay unread;
- two apps never share state;
- a 3 × 5 × 20 bulk count.

### password-reset-flask: Flask, injectable clock and RNG
| Bug | Lesson |
|---|---|
| request never issues a code | trace request → service → store |
| expiry compared as `30 * 1000` (ms vs s) | units |
| new password set on a `dict(...)` copy | persistence |
| confirm doesn't normalise email case | normalise at every entry point |
| code reusable (`used` never set) | single-use secrets |
| attempts never counted | brute-force protection |
| unknown email → 404 (README-only) | account enumeration |

The 60 hidden tests cover:
- leading zeros (`000042`) and codes 0 / 999999;
- exactly 30 s still valid, 30.001 s expired;
- a new code replaces the old one and resets attempts;
- the 6th attempt is 429 even with the right code, and the lock survives time;
- invalid passwords don't burn attempts;
- 11 malformed codes, including full-width `１２３４５６` and Arabic-Indic `١٢٣٤٥٦` digits;
- passwords measured in **bytes** (😀×18 ok, ×19 rejected);
- old password stops working;
- one user's code can't reset another;
- identical responses for known and unknown emails;
- the code is never echoed;
- no state leaks between tests.

### tickets-java: plain Java 17, Spring-shaped, roles CUSTOMER / AGENT / ADMIN
| Bug | Lesson |
|---|---|
| `create` never calls `repo.save` | the reported "tickets not saved" |
| reply added to `new ArrayList<>(replies)` | the reported "replies not working" |
| customer list not filtered by owner | car-rental style data leak |
| `role == "AGENT"` (roles are upper-cased at load, so they're new String objects) | Java string identity |
| `((String) body.get("message")).strip()` → NPE → 500 | the reported "missing null check" |
| CLOSED not final | state machine |
| customer may set any status (README-only) | role rules |

The 34 hidden tests cover:
- 401 across 6 calls × 5 bad users;
- not-visible and missing look identical;
- 8 malformed ids;
- the status machine (full lifecycle, illegal moves change nothing, CLOSED is final for every role);
- only admins assign, and the assignee must be an agent;
- returned lists can't mutate state;
- Hindi and emoji replies round-trip;
- **200 concurrent replies all kept, 200 concurrent creates get unique ids.**

The gate also caught three problems in my drafts:
- **In MovieDB, one bug hid another.** With the route missing, the other-user test passed by accident, so I moved that bug elsewhere.
- **The Java reference had a real race.** 200 concurrent replies kept only 196, so the service now locks.
- **The shared Java test runner ran a compiler-generated lambda as a test.** It now runs only public, non-synthetic methods, in both Java packs.

## 4. Edge-case checklist for every new challenge
- **Auth:** missing, blank, whitespace and unknown user on **every** route; the header name is case-insensitive.
- **Roles:** the forbidden action creates/changes nothing; "not yours" looks exactly like "not found".
- **Input:**
  - wrong JSON type for each field (number, bool, null, array, object);
  - blank and whitespace strings, max and max+1 lengths;
  - Unicode, emoji and non-ASCII digits;
  - non-JSON body, array body, missing body.
- **IDs:** unknown, 0, negative, decimal, non-numeric, over-long, padded with spaces.
- **State:** do it twice (idempotent or 409); undo then redo; the forbidden transition changes nothing.
- **Time:** the exact boundary is valid, boundary + ε is invalid; injectable clock; UTC.
- **Lists:** empty list returns `[]` not 404; ordering ties broken by id; filters case-insensitive; never other users' rows.
- **Persistence:** read back after every write; never mutate a copy; returned objects can't change stored state.
- **Concurrency** (Java/Node): N parallel writes all kept and ids unique.
- **Security:** no enumeration, no secret echo, constant-time compare, no stack traces in errors.
- **Isolation:** two app instances share nothing; tests pass in any order and alone.

## Sources
- fastprep.io: Amazon AI-assisted debugging OA (MovieDB follows and notifications), Nov 2026
- cowinx.com: Amazon SDE OA AI repository task (AdminMovieController, unread count)
- interviewfox.ai: Amazon CoderPad (password reset bugs, undefined-variable test file, bad assistant diffs)
- aicodinginterview.com/interviews/amazon: 44 OA reports (stacks, domains, test counts, assistant behaviour)
- nyrion.ai/companies/amazon: format, MovieDB watch lists, review backend, car rental
- leetcode.com/discuss: OA invite formats (Aug 2026), "Amazon has changed its Online Assessment pattern" (MovieDB MERN, Category Browser)
- prachub.com, fastprep.io, interviewfox.ai, codetalenthub.io, getresumefolio.com: Meta AI-enabled / AI-native rounds
