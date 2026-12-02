# Database

Schema: `supabase/migrations/0001_init.sql`. Apply it in the Supabase SQL editor (or `supabase db push`).

- `profiles` (1:1 with `auth.users`, auto-created by trigger on signup)
- Resume: `resumes` → `resume_analyses`, `resume_claims`; `projects`
- Practice: `submissions`, `user_progress` (PK user/type/slug), `quiz_attempts`
- Interviews: `mock_interviews` → `interview_turns`
- Planning: `study_plans` → `study_tasks` (each task stores a `reason`)
- Revision: `notes`, `bookmarks`, `flashcards` (SM-2 fields)
- `ai_usage` (append-only from the client's perspective)

Every user table: `user_id → auth.users on delete cascade`, RLS policy `user_id = auth.uid()`. `anon` has no table access.
Storage: private bucket `resumes`, 5 MB, PDF/DOCX only, objects must be under `<uid>/`.
Static content (problems, lessons, quizzes) is referenced by `slug` and lives in the repo.

## 0004 — DSA round

- `mock_interviews.problem_slug` (bank slug), `phase` (intro…wrap), `workspace` jsonb `{language, code, codeAtLastTurn, updatedAt}` (size-capped).
- `submissions.interview_id`, `submissions.results` (summary only: status, counts, first failure).
- `interview_events` — append-only room log (`run`, `remote_run`, `submit`, `paste`, `idle`, `language`, `hint`, `phase`, `reset`). RLS: users can read and insert their own rows, and only into their own interviews; no update/delete.
- Problems, hints and hidden tests are **not** stored in the database: they live in `src/lib/dsa` and hidden-test expectations are computed from reference solutions with a seeded generator.

## 0005 — Public profiles, ratings, hardening
- `profiles`: `public_handle` (unique, `^[a-z0-9_]{3,24}$`), `is_public` (default false), `public_show_scores`, `notifications_seen_at`.
- `mock_interviews`: `user_rating` (1–5), `rating_note` (≤500).
- **Server-only writes.** `authenticated` may insert only the setup columns of `mock_interviews` and update only `phase`, `workspace`, `user_rating`, `rating_note`; it can no longer insert/update `submissions`. Status, report, score and judge submissions are written by the service role inside the app, always scoped by `user_id`. TRUNCATE/REFERENCES/TRIGGER revoked from API roles.
- `public_profile(handle)` — `security definer`, returns JSON only when the owner opted in: first name, role, join date and the activity metadata the XP engine needs (no transcripts, resume, code or email). Executable by `anon`.

## 0006 — Focused practice
- `mock_interviews.topic` (≤200 chars, e.g. a system design case) and `project_id` (FK → projects, on delete set null); both insertable by the user.
- `projects`: users may update only `title`, `description`, `technologies`, `repo_url`; `repo_snapshot` and `analysis` are written by the server.

## 0007 — Task source
- `study_tasks.source` (`user` | `report` | `planner` | …). Only non-`user` tasks earn XP, so typing your own tasks can't farm points. `public_profile` updated to match.

## 0008 — Ping
- `ping()` — `security definer`, returns `1` without reading user data. Used by `/api/health?db=1` and the keep-alive GitHub Action.

## 0009 — Server-only transcripts
- `insert/update/delete` on `interview_turns` revoked from `authenticated`; turns are written by the service role in the turn route, scoped by `user_id`. Users can still read their own turns (RLS).
- `interview_events` gains the `nudge` event type (used to enforce the 2-minute nudge gap).

## 0010 — Content review gate
- `content_reviews (item_id, version, status draft|reviewed|live, reviewed_by)` — overrides the status shipped in code for one version of a content item. Readable by signed-in users; written only by the server after an `ADMIN_EMAILS` check. Editing an item bumps its version, so it needs review again.
- `content_reports` — "Report a problem" (reason + optional note), one open report per user per item version; users insert/read only their own rows.
- `content_hidden_items()` — `security definer`; item versions with open reports from 3+ different users (hidden until an admin resolves them). Exposes no reporter identities.

## 0011 — Whiteboard per turn
- `interview_turns.board` (≤ 9,000 chars): the whiteboard as compact text sent with that answer. Written only by the server with the turn; diagram evidence in reports is checked against it.

## 0012 — Review gate hardening
- Users may read only `item_id, version, status, updated_at` of `content_reviews`.
- `content_hidden_items()` counts only reports from confirmed accounts at least 7 days old.

## 0013 — System design round
- `mock_interviews.design_case` (lab case slug, insertable by the user; the server ignores cases the user can't see or of the wrong kind).
- `mock_interviews.phase` also accepts the design phases: requirements, estimates, api, high_level, deep_dive, curveball (wrap is shared).

## 0014 — Machine coding
- `mock_interviews.kind` accepts `machine_coding`; `mc_problem` (bank slug, insertable at setup); phases `build`, `review`.
- `mock_interviews.mc_snapshot` (< 200 KB): the files saved at the reveal, written only by the server (users can't update it), used for the extensibility diff.
- Hidden-test submits go to `submissions` (server-only writes) with `problem_slug = 'mc:<slug>'`, so they never count as DSA solves or DSA coding accuracy.

## 0015 — Online assessments
- `oa_attempts (preset, status, current_section, sections, answers, results, secret, tab_switches, judge_runs, last_judge_at)`. Only the server writes to it (service role, after an ownership check), so section timers and grading can't be bypassed. Users can read their own rows except `secret` (aptitude seeds and option orders); column grants enforce that.
- `study_tasks.source` adds `assessment` (weak topics from a finished assessment, platform-made like report tasks).

## 0016 — Story bank and loops
- `stories (title, situation, task, action, result, metrics, mapping, mapped_at)`: owned by the user (RLS). `mapping` (themes with verified quotes) is written by the server only — users have no update grant on it.
- `loops (company, elimination, status, current_round, rounds, debrief)`: server-written; users read their own.
- `mock_interviews.kind` adds `bar_raiser`, `hiring_manager`, `values`; `story_id` (insertable by the user, own stories only) and `loop_id` (server-set). `oa_attempts.loop_id` (server-set).

## 0017 — DSA formats
- `mock_interviews.kind` adds `dsa_pair`, `debugging`, `test_writing`.
- `mock_interviews.format` (jsonb): the problem pair and when the candidate moved on, the planted bug ids, or the problem to test. Set at creation; afterwards only the server changes it (no user update grant).
- `interview_events.type` adds `switch`. Debugging-round submissions use `problem_slug = 'dbg:<slug>'` so they never count as solves.

## 0018 — AI-assisted round
- `ai_round_attempts (pack_slug, kind, mode, status, started_at, duration_s, files, version, result, judge_runs, last_judge_at)` and `ai_round_events (attempt_id, type, payload)`: written only by the server; users read their own. `files` autosaves with optimistic `version` checks (a stale tab can't overwrite newer work).
- `mock_interviews.kind` adds `ai_literacy`, `dsa_ai`; `mock_interviews.ai_mode` (`off` / `hint` / `full`); `interview_events.type` adds `assistant_msg`, `assistant_reply`.

## 0019 — Report feedback and real outcomes
- `report_feedback (interview_id, accurate yes|partly|no, note)`: one per user per report; users may update only `accurate` and `note`.
- `interview_outcomes (company, stage, outcome, happened_on, note)`: real interviews logged by the user; private (RLS).

