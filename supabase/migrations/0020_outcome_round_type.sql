-- 0020 · Real interview outcomes: which kind of round it was, and an optional self-rating. Both optional; the table's
-- existing row-level security and delete cascade (0019) already cover them.
alter table public.interview_outcomes add column if not exists round_kind text
  check (round_kind in ('dsa', 'hld', 'lld', 'machine_coding', 'behavioral', 'fundamentals', 'ai_assisted', 'other'));
alter table public.interview_outcomes add column if not exists self_rating smallint check (self_rating between 1 and 4);
