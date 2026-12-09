-- Keep the legacy board for earlier clients. Seed the new board without changing old rows.
create or replace function public.lb_rule(g text, out lo int, out hi int, out low boolean)
language sql immutable as $fn$
  select r.lo, r.hi, r.low from (values
    ('ball', 1, 2000, false), ('shuffle', 1, 2000, false), ('catch', 1, 500, false), ('swim', 1, 1000, false), ('swim_total', 1, 3000, false),
    ('stack', 1, 2000, false), ('puff', 3, 3600, true), ('toss', 1, 300, false), ('piano', 1, 10000, false),
    ('curl', 1, 300, false), ('type', 1, 500, false), ('sled', 1, 20000, false)
  ) as r(g, lo, hi, low) where r.g = lb_rule.g
$fn$;

insert into public.lb_scores (game, oid, name, score, dev_mode, removed, created_at, updated_at)
select 'swim_total', oid, name, 3 * score, dev_mode, removed, created_at, updated_at
from public.lb_scores where game = 'swim' and score between 1 and 1000
on conflict (game, oid) do nothing;
