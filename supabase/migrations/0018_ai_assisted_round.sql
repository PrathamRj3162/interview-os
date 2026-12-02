-- 0018 · AI-assisted coding round: repo challenges with an assistant, an event log and server-side grading.
-- Every write goes through the server (service role) after an ownership check, so the timer, the official score and
-- the assistant log can't be edited from the browser. Users read their own attempts and events.
create table if not exists public.ai_round_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_slug text not null check (pack_slug ~ '^[a-z0-9-]{2,60}$'),
  kind text not null check (kind in ('ai_repo_fix', 'ai_repo_feature')),
  mode text not null check (mode in ('off', 'hint', 'full')),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  started_at timestamptz not null default now(),
  duration_s int not null check (duration_s between 600 and 7200),
  files jsonb not null default '{}'::jsonb check (pg_column_size(files) < 400000),
  version int not null default 1,
  result jsonb check (result is null or pg_column_size(result) < 100000),
  judge_runs int not null default 0 check (judge_runs >= 0),
  last_judge_at timestamptz,
  completed_at timestamptz
);
create index if not exists ai_round_attempts_user_idx on public.ai_round_attempts(user_id, started_at desc);
alter table public.ai_round_attempts enable row level security;
drop policy if exists "ai_round_attempts: read own" on public.ai_round_attempts;
create policy "ai_round_attempts: read own" on public.ai_round_attempts for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.ai_round_attempts from anon, authenticated;
grant select on public.ai_round_attempts to authenticated;

create table if not exists public.ai_round_events (
  id bigserial primary key,
  attempt_id uuid not null references public.ai_round_attempts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  type text not null check (type in ('run', 'run_all', 'open_file', 'edit', 'paste', 'assistant_msg', 'assistant_reply', 'assistant_blocked', 'test_modified', 'tab_blur', 'submit')),
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) < 40000),
  created_at timestamptz not null default now()
);
create index if not exists ai_round_events_attempt_idx on public.ai_round_events(attempt_id, created_at);
alter table public.ai_round_events enable row level security;
drop policy if exists "ai_round_events: read own" on public.ai_round_events;
create policy "ai_round_events: read own" on public.ai_round_events for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.ai_round_events from anon, authenticated;
grant select on public.ai_round_events to authenticated;
grant usage on sequence public.ai_round_events_id_seq to service_role;

-- AI-literacy behavioural round and DSA with an AI copilot (planted flaws) reuse mock interviews.
alter table public.mock_interviews drop constraint if exists mock_interviews_kind_check;
alter table public.mock_interviews add constraint mock_interviews_kind_check check (kind in
  ('resume_screen','hr','dsa','fundamentals','project','lld','hld','behavioral','full','company','machine_coding',
   'bar_raiser','hiring_manager','values','dsa_pair','debugging','test_writing','ai_literacy','dsa_ai'));
-- Per-round AI switch: 'off' (no assistant), 'hint' (helper), 'full' (copilot). Shown as AI-ON / AI-OFF.
alter table public.mock_interviews add column if not exists ai_mode text not null default 'off' check (ai_mode in ('off', 'hint', 'full'));
grant insert (ai_mode) on public.mock_interviews to authenticated;
alter table public.interview_events drop constraint if exists interview_events_type_check;
alter table public.interview_events add constraint interview_events_type_check
  check (type in ('run','remote_run','submit','paste','idle','language','hint','phase','reset','nudge','extension','switch','assistant_msg','assistant_reply'));
