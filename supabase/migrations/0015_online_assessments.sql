-- 0015 · Online assessments: timed sectional mocks (coding, aptitude, work style, CS MCQ).
-- Every write goes through the server (service role) so section timers, grading and answer keys stay server-side.
-- Users can read their own attempts, except `secret` (seeds and option orders that would reveal answers).
create table if not exists public.oa_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  preset text not null check (preset ~ '^[a-z0-9-]{2,40}$'),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  current_section smallint not null default 0 check (current_section >= 0 and current_section < 20),
  sections jsonb not null check (pg_column_size(sections) < 20000),
  answers jsonb not null default '{}'::jsonb check (pg_column_size(answers) < 400000),
  results jsonb not null default '{}'::jsonb check (pg_column_size(results) < 100000),
  secret jsonb not null default '{}'::jsonb check (pg_column_size(secret) < 20000),
  tab_switches int not null default 0 check (tab_switches >= 0),
  judge_runs int not null default 0 check (judge_runs >= 0),
  last_judge_at timestamptz,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists oa_attempts_user_idx on public.oa_attempts(user_id, started_at desc);

alter table public.oa_attempts enable row level security;
drop policy if exists "oa_attempts: read own" on public.oa_attempts;
create policy "oa_attempts: read own" on public.oa_attempts for select to authenticated using ((select auth.uid()) = user_id);

revoke all on public.oa_attempts from anon, authenticated;
grant select (id, user_id, preset, status, current_section, sections, answers, results, tab_switches, judge_runs, last_judge_at, started_at, completed_at)
  on public.oa_attempts to authenticated;

-- Weak-topic tasks from an assessment are platform-made, like report tasks.
alter table public.study_tasks drop constraint if exists study_tasks_source_check;
alter table public.study_tasks add constraint study_tasks_source_check check (source in ('user', 'planner', 'report', 'assessment'));
