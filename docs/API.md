# API

Mutations are Next.js Server Actions (POST, same-origin, CSRF-protected by Next's origin check).

| Action | File | Input | Notes |
|---|---|---|---|
| signIn / signUp / signOut | app/actions/auth.ts | email, password, full_name | Uniform errors (no account enumeration) |
| requestPasswordReset / updatePassword | app/actions/auth.ts | email / password+confirm | Reset always returns the same message |
| saveProfile | app/actions/profile.ts | profile form | zod `profileSchema` |
| setAiConsent | app/actions/profile.ts | checkbox | Gates sending resume text to AI |
| setPublicProfile | app/actions/profile.ts | is_public, public_handle, public_show_scores | Opt-in public page at `/u/:handle`; reserved and taken handles rejected |
| rateInterview | app/actions/interview.ts | id, rating 1–5, note? | Emoji rating of your own interview |
| markProgress | app/actions/learn.ts | itemType, slug, done | Lessons and design cases studied (`user_progress`) |
| gradeQuiz | app/actions/learn.ts | topic, ids, a_<id> | Server-side grading; misses → flashcards |
| reviewCard / addCard / deleteCard / cardsFromReports | app/actions/learn.ts | — | SM-2 review and deck management |
| generateWeek / addTask / deleteTask / toggleTask | app/actions/tasks.ts | — | Planner; tasks are your own rows (RLS) |
| addProject / analyseProject / deleteProject | app/actions/projects.ts | title, repo_url… | Public GitHub only; analysis written with the service role |
| reportProblem | app/actions/content.ts | itemId, version, reason, note? | Any user; one open report per item version |
| setContentStatus / resolveReports | app/actions/content.ts | itemId, version, status | Admin only (`ADMIN_EMAILS`); failing checks can't go live |
| markAttempted | app/actions/learn.ts | kind, slug | Unlocks a design case's reference (self-reported) |
| gradePrimer | app/actions/learn.ts | slug, answers[] | Server-graded primer checks; all correct = studied |
| gradeDesignDrill | app/actions/design-drill.ts | items[{slug, answer}] | Key points credited only with quotes verified in code; misses → flashcards; one AI request |
| gradeExplain / checkPredict | app/actions/explain.ts | id, answer | Explain-it key points (verified quotes; misses → cards) · predict-the-output checked on the server |
| startOa / saveOaAnswers / submitOaSection / endOa / noteTabSwitch | app/actions/oa.ts | preset · attempt id, section, answers | Server-timed sections; late answers are refused and the section auto-submits with what was saved. `endOa` submits every remaining section now (saved answers only) and opens the result |
| checkAptitude / checkWorkStyle | app/actions/oa.ts | topic+seed / id+order, choice | Practice answers checked on the server |
| saveStory / deleteStory / mapStory / gradeRetell / startStoryRound | app/actions/stories.ts | story fields · id · retell, seconds | Mapping and retell credit only verified quotes; mapping is written by the server |
| startLoopAction / openRoundAction | app/actions/loops.ts | company, elimination · loop id | Rounds are created when opened; the loop advances from each round's own result |
| checkTests | app/actions/dsa-formats.ts | interview id, tests text | Write-the-tests round: saves tests; returns validity and planted bugs caught (which ones only in the report) |
| startAiRound / saveAiFiles / logAiEvents / submitAiRound | app/actions/ai-round.ts | pack, mode · files, version · events · final files | Server-timed; versioned autosave; one idempotent official grade on Judge0 |
| runAiVisible | app/actions/ai-round.ts | attempt id, files | Node/Java packs: runs the ORIGINAL visible tests on Judge0 (never hidden); one run per 8 s, 60 per round; logged server-side as `run_all` with `server: true` |
| saveReportFeedback / logOutcome / deleteOutcome | app/actions/debrief.ts | interview id + yes/partly/no · outcome form | Feedback on report accuracy; real interview outcomes (private) |
| deleteAccount | app/actions/profile.ts | confirm="DELETE" | Service role; deletes user (cascade) then storage |

Routes: `GET /api/health` → `{ ok, database, ai: [providerIds], region }`; `?db=1` adds `roundTripsMs` from three `ping()` calls. `POST /api/csp-report` collects CSP violation reports (logged, no body stored). `GET /auth/callback` → email confirm / recovery.

## Interview routes (JSON, session cookie, RLS-scoped)

| Route | Body | Notes |
|---|---|---|
| `POST /api/interview/:id/turn` | `{action:"start"}` · `{action:"answer", content, code?, board?, language?, pasted?}` · `{action:"hint"}` · `{action:"nudge", reason:"idle"\|"failed_run"\|"paste"}` | One interviewer turn, streamed as SSE: `delta` (text), then `done` (`{turn, phase, timing}`) or `error`. Live AI budget 8 s/attempt, 15 s total. DSA: deterministic opening and graded hints (no AI). `nudge` (DSA only) is limited to one per 2 minutes and counts toward the AI limit; mock mode asks a question, never a hint. Turns are written with the service role. **Time limit:** 2 minutes after `started_at + duration_min` this route — and the board, switch, copilot, machine-coding, DSA run/submit routes and `checkTests` — return 409 `{error, timeUp: true}`. |
| `POST /api/interview/:id/run` | `{language, code, mode:"run"\|"submit"}` | Judge0 execution. `run` = examples, `submit` = examples + hidden tests (saved to `submissions`). Judge limit + cooldown → 429. |
| `POST /api/interview/:id/events` | `{events:[{type,payload}], workspace?:{language, code}}` | Room telemetry (browser run summary, paste, idle, language, reset) + server autosave. zod per event type. |
| `POST /api/interview/:id/board` | `{elements}` | Whiteboard autosave for HLD/LLD rounds (≤180 KB, in `workspace.board`); redraw state only — what the interviewer saw is stored per turn. |
| `POST /api/interview/:id/mc` | `{action:"state"}` · `{action:"save", files}` · `{action:"run", files, stdin}` · `{action:"submit", files}` · `{action:"review"}` | Machine coding: the server applies its clock first (reveal + snapshot, switch to review); saves are refused once the review starts; run/submit go to Judge0 multi-file and count toward the daily judge limit; submits are stored server-side. |
| `POST /api/interview/:id/summary` | — | 3-sentence spoken feedback right after ending (live AI budget). |
| `POST /api/interview/:id/complete` | — | Idempotent report generation (status lock, service role). With `Accept: text/event-stream` it streams `stage` events then `done`. Falls back to a chunked evaluation if the one-shot call fails. DSA facts, metrics, verdict and paste flags are computed in code. |
| `POST /api/voice/stt` | multipart `audio` (≤4 MB) | Whisper via Groq, only when `GROQ_API_KEY` is set (503 otherwise); counts toward the daily AI limit. |
| `GET /api/player` | — | Rank, level, XP and streak for the player card. |
| `GET /api/notifications` · `POST` | — | Derived in-app notifications with unread state; POST marks all read. |

| `/api/interview/[id]/switch` | POST | Two-problem round: move on to problem 2 (server-timed, once). |

## Online assessment routes
| Route | Method | Notes |
|---|---|---|
| `/api/oa/[id]/run?slug=` | POST `{language, code, mode}` | Run = examples, Submit = hidden tests (best result kept). Only for a problem in the open coding section, before its deadline. Counts toward the daily judge limit. |
| `/api/oa/[id]/save?slug=` | POST `{workspace}` | Editor autosave for the open coding section. |

## AI-assisted round routes
| Route | Method | Notes |
|---|---|---|
| `/api/ai-round/[id]/assist` | POST `{message, openPath, openContent}` | Repo assistant. Read-only; sees README, ticket, visible tests and the open file. HINT-ONLY filter enforced in code; one message in flight; shared AI quota. |
| `/api/interview/[id]/copilot` | POST `{message}` | DSA copilot (FULL). Deterministic; planted flaws on a schedule; every reply logged with its flaw id. |
