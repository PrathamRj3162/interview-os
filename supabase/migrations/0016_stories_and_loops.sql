-- 0016 · Behavioural story bank, new behavioural rounds and the loop simulator.

-- STAR stories: fully owned by the user. `mapping` (themes each story shows, with verified quotes) is written by the
-- server after AI mapping, so users can't edit it directly.
create table if not exists public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  situation text not null default '' check (char_length(situation) <= 2000),
  task text not null default '' check (char_length(task) <= 2000),
  action text not null default '' check (char_length(action) <= 4000),
  result text not null default '' check (char_length(result) <= 2000),
  metrics text not null default '' check (char_length(metrics) <= 500),
  mapping jsonb check (mapping is null or pg_column_size(mapping) < 20000),
  mapped_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists stories_user_idx on public.stories(user_id, created_at);
alter table public.stories enable row level security;
drop policy if exists "stories: own" on public.stories;
create policy "stories: own" on public.stories for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.stories from anon, authenticated;
grant select, delete on public.stories to authenticated;
grant insert (user_id, title, situation, task, action, result, metrics) on public.stories to authenticated;
grant update (title, situation, task, action, result, metrics, updated_at) on public.stories to authenticated;

-- Loops: a chain of rounds for one company preset. Written only by the server (outcomes decide elimination).
create table if not exists public.loops (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null check (char_length(company) between 1 and 60),
  elimination boolean not null default true,
  status text not null default 'in_progress' check (status in ('in_progress', 'eliminated', 'completed')),
  current_round smallint not null default 0 check (current_round >= 0 and current_round < 12),
  rounds jsonb not null check (pg_column_size(rounds) < 40000),
  debrief jsonb check (debrief is null or pg_column_size(debrief) < 60000),
  started_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists loops_user_idx on public.loops(user_id, started_at desc);
alter table public.loops enable row level security;
drop policy if exists "loops: read own" on public.loops;
create policy "loops: read own" on public.loops for select to authenticated using ((select auth.uid()) = user_id);
revoke all on public.loops from anon, authenticated;
grant select on public.loops to authenticated;

-- New behavioural round kinds; a round can be about one story and can belong to a loop (server-set).
alter table public.mock_interviews drop constraint if exists mock_interviews_kind_check;
alter table public.mock_interviews add constraint mock_interviews_kind_check check (kind in
  ('resume_screen','hr','dsa','fundamentals','project','lld','hld','behavioral','full','company','machine_coding',
   'bar_raiser','hiring_manager','values'));
alter table public.mock_interviews add column if not exists story_id uuid references public.stories(id) on delete set null;
grant insert (story_id) on public.mock_interviews to authenticated;
alter table public.mock_interviews add column if not exists loop_id uuid references public.loops(id) on delete set null;
alter table public.oa_attempts add column if not exists loop_id uuid references public.loops(id) on delete set null;
grant select (loop_id) on public.oa_attempts to authenticated;
