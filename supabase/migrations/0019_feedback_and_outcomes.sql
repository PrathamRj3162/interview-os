-- 0019 · Report debrief: "Was this feedback accurate?" and real interview outcomes (both owned by the user).
create table if not exists public.report_feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  interview_id uuid not null references public.mock_interviews(id) on delete cascade,
  accurate text not null check (accurate in ('yes', 'partly', 'no')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, interview_id)
);
alter table public.report_feedback enable row level security;
drop policy if exists "report_feedback: own" on public.report_feedback;
create policy "report_feedback: own" on public.report_feedback for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.report_feedback from anon, authenticated;
grant select, insert, delete on public.report_feedback to authenticated;
grant update (accurate, note) on public.report_feedback to authenticated;

create table if not exists public.interview_outcomes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  company text not null check (char_length(company) between 1 and 60),
  stage text not null check (stage in ('oa', 'phone', 'technical', 'onsite', 'hr', 'final')),
  outcome text not null check (outcome in ('passed', 'rejected', 'pending', 'offer')),
  happened_on date not null,
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index if not exists interview_outcomes_user_idx on public.interview_outcomes(user_id, happened_on desc);
alter table public.interview_outcomes enable row level security;
drop policy if exists "interview_outcomes: own" on public.interview_outcomes;
create policy "interview_outcomes: own" on public.interview_outcomes for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
revoke all on public.interview_outcomes from anon, authenticated;
grant select, insert, delete on public.interview_outcomes to authenticated;
