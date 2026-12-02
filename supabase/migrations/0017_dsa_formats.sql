-- 0017 · DSA formats: two-problem rounds, debugging rounds and write-the-tests rounds.
alter table public.mock_interviews drop constraint if exists mock_interviews_kind_check;
alter table public.mock_interviews add constraint mock_interviews_kind_check check (kind in
  ('resume_screen','hr','dsa','fundamentals','project','lld','hld','behavioral','full','company','machine_coding',
   'bar_raiser','hiring_manager','values','dsa_pair','debugging','test_writing'));

-- Round format: the problem pair and when the candidate moved on, or the planted bugs / mutants.
-- Set at creation; afterwards only the server changes it.
alter table public.mock_interviews add column if not exists format jsonb check (format is null or pg_column_size(format) < 100000);
grant insert (format) on public.mock_interviews to authenticated;
revoke update (format) on public.mock_interviews from authenticated;

alter table public.interview_events drop constraint if exists interview_events_type_check;
alter table public.interview_events add constraint interview_events_type_check
  check (type in ('run','remote_run','submit','paste','idle','language','hint','phase','reset','nudge','extension','switch'));
