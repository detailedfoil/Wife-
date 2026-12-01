-- Pikku Norppa leaderboards. Run this once in Supabase: SQL Editor > New query > paste > Run. Safe to run again.
-- It uses the same passcode as the feedback page (the feedback_key table from feedback/setup.sql), so there is nothing to change here.
-- The play stats (events table) and the weekly balancer are not touched.

-- One row per seal per game: that seal's best score. oid is the seal's random id on the phone (the same id online play uses).
create table if not exists lb_scores (
  id bigint generated always as identity primary key,
  game text not null,
  oid text not null,
  name text not null,
  score int not null,
  dev_mode boolean default false,     -- the best was set with developer mode on
  removed boolean default false,      -- taken off the board by the owner; that seal can never get back on this game's board
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (game, oid)
);
alter table lb_scores enable row level security;
-- no policies: the public key cannot read or write the table directly, only through the functions below

-- The owner's seals (one per phone). Every score from these shows as "Developer", as one row.
create table if not exists lb_devs (oid text primary key, added_at timestamptz default now());
alter table lb_devs enable row level security;

-- In case the feedback page was never set up: the passcode lives here (put yours in with the feedback setup file)
create table if not exists feedback_key (pass text not null);
alter table feedback_key enable row level security;

-- Which games have a board, the sane range of a score, and whether lower is better (Puffer Sweeper is seconds to clear the ice).
-- Blackjack and Coffee Memory have no board.
create or replace function lb_rule(g text, out lo int, out hi int, out low boolean)
language sql immutable as $fn$
  select r.lo, r.hi, r.low from (values
    ('ball', 1, 2000, false), ('shuffle', 1, 2000, false), ('catch', 1, 500, false), ('swim', 1, 1000, false),
    ('stack', 1, 2000, false), ('puff', 3, 3600, true), ('toss', 1, 300, false), ('piano', 1, 10000, false),
    ('curl', 1, 300, false), ('type', 1, 500, false), ('sled', 1, 20000, false)
  ) as r(g, lo, hi, low) where r.g = lb_rule.g
$fn$;

-- This preference belongs to the same device identity as its leaderboard scores.
create table if not exists lb_preferences (
  oid text primary key, key_hash bytea not null, hidden boolean not null, revision bigint not null
);
alter table lb_preferences enable row level security;
revoke all on table lb_preferences from public, anon, authenticated;

create or replace function lb_participation(p_oid text, p_key text, p_hidden boolean, p_revision bigint)
returns json language plpgsql security definer set search_path = public as $fn$
declare pref lb_preferences;
begin
  if p_oid is null or length(p_oid) not between 4 and 64 or p_key is null or p_key !~ '^[0-9a-f]{64}$'
     or p_hidden is null or p_revision is null or p_revision <= 0 then
    return json_build_object('ok', false);
  end if;
  perform pg_advisory_xact_lock(hashtextextended(p_oid, 0));
  insert into lb_preferences values (p_oid, sha256(convert_to(p_key, 'UTF8')), p_hidden, p_revision)
    on conflict (oid) do update set hidden = excluded.hidden, revision = excluded.revision
    where lb_preferences.key_hash = excluded.key_hash and lb_preferences.revision < excluded.revision;
  select * into pref from lb_preferences where oid = p_oid;
  return json_build_object('ok', pref.key_hash = sha256(convert_to(p_key, 'UTF8'))
    and pref.hidden = p_hidden and pref.revision = p_revision);
end
$fn$;
revoke all on function lb_participation(text, text, boolean, bigint) from public;
grant execute on function lb_participation(text, text, boolean, bigint) to anon;

-- The board for one game: one row per player, the owner's phones merged into one "dev" player.
create or replace function lb_board(g text)
returns table (k text, id bigint, name text, score int, dev boolean, at timestamptz)
language sql stable security definer set search_path = public as $fn$
  select distinct on (k) k, id, name, score, dev, updated_at from (
    select case when d.oid is not null then 'dev' else s.oid end as k, s.id, s.name, s.score, d.oid is not null as dev, s.updated_at
    from lb_scores s left join lb_devs d on d.oid = s.oid
    where s.game = g and not s.removed
      and not exists (select 1 from lb_preferences p where p.oid = s.oid and p.hidden)
  ) x
  order by k, case when (lb_rule(g)).low then score else -score end, updated_at
$fn$;
revoke all on function lb_board(text) from public, anon, authenticated;

-- Place of a score on a board (1 = top), not counting the player itself. Equal scores share a place.
create or replace function lb_place(g text, me text, sc int)
returns int language sql stable security definer set search_path = public as $fn$
  select 1 + count(*)::int from lb_board(g) b
  where b.k <> me and (case when (lb_rule(g)).low then b.score < sc else b.score > sc end)
$fn$;
revoke all on function lb_place(text, text, int) from public, anon, authenticated;

-- A seal's best for a game. Keeps the better of the old and new score. Answers where the player was before and is now.
create or replace function lb_submit(p_game text, p_oid text, p_name text, p_score int, p_dev boolean default false)
returns json language plpgsql security definer set search_path = public as $fn$
declare r record; old lb_scores; is_dev boolean; me text; before int; better boolean;
begin
  select * into r from lb_rule(p_game);
  if r.hi is null then return json_build_object('ok', false, 'why', 'game'); end if;
  if p_oid is null or length(p_oid) not between 4 and 64 then return json_build_object('ok', false, 'why', 'id'); end if;
  perform pg_advisory_xact_lock(hashtextextended(p_oid, 0));
  if exists (select 1 from lb_preferences where oid = p_oid and hidden) then
    return json_build_object('ok', false, 'why', 'hidden');
  end if;
  p_name := left(btrim(coalesce(p_name, '')), 20);
  if length(p_name) = 0 then return json_build_object('ok', false, 'why', 'name'); end if;
  if p_score is null or p_score < r.lo or p_score > r.hi then return json_build_object('ok', false, 'why', 'range'); end if;
  is_dev := exists (select 1 from lb_devs where oid = p_oid);
  -- developer mode scores only count from the owner's own phones
  if coalesce(p_dev, false) and not is_dev then return json_build_object('ok', false, 'why', 'dev'); end if;
  me := case when is_dev then 'dev' else p_oid end;
  select * into old from lb_scores where game = p_game and oid = p_oid;
  if found and old.removed then return json_build_object('ok', false, 'why', 'removed'); end if;
  select score into before from lb_board(p_game) where k = me;
  better := not found or (case when r.low then p_score < before else p_score > before end);
  if old.id is null then
    insert into lb_scores (game, oid, name, score, dev_mode) values (p_game, p_oid, p_name, p_score, coalesce(p_dev, false));
  elsif (r.low and p_score < old.score) or (not r.low and p_score > old.score) then
    update lb_scores set score = p_score, name = p_name, dev_mode = coalesce(p_dev, false), updated_at = now() where id = old.id;
  else
    update lb_scores set name = p_name where id = old.id;
  end if;
  return json_build_object('ok', true, 'better', better,
    'prev_rank', case when before is null then null else lb_place(p_game, me, before) end,
    'rank', lb_place(p_game, me, (select score from lb_board(p_game) where k = me)),
    'total', (select count(*) from lb_board(p_game)));
end
$fn$;
grant execute on function lb_submit(text, text, text, int, boolean) to anon;

-- What a board shows: the top 50, the player's own row, and the player's friends (the seals met online, sent by the phone).
create or replace function lb_top(p_game text, p_oid text, p_friends text[] default '{}')
returns json language plpgsql stable security definer set search_path = public as $fn$
declare me text; low boolean;
begin
  if (select hi from lb_rule(p_game)) is null then return json_build_object('ok', false, 'why', 'game'); end if;
  if exists (select 1 from lb_preferences where oid = p_oid and hidden) then
    return json_build_object('ok', false, 'why', 'hidden');
  end if;
  low := (lb_rule(p_game)).low;
  me := case when exists (select 1 from lb_devs where oid = p_oid) then 'dev' else p_oid end;
  return json_build_object('ok', true,
    'total', (select count(*) from lb_board(p_game)),
    'top', coalesce((select json_agg(json_build_object('i', id, 'n', case when dev then '' else name end, 's', score, 'd', dev, 'me', k = me, 'r', lb_place(p_game, k, score)) order by case when low then score else -score end, at)
      from (select * from lb_board(p_game) order by case when low then score else -score end, at limit 50) t), '[]'::json),
    'mine', (select json_build_object('i', id, 'n', case when dev then '' else name end, 's', score, 'd', dev, 'me', true, 'r', lb_place(p_game, k, score)) from lb_board(p_game) where k = me),
    'friends', coalesce((select json_agg(json_build_object('i', id, 'n', case when dev then '' else name end, 's', score, 'd', dev, 'me', k = me, 'r', lb_place(p_game, k, score)) order by case when low then score else -score end, at)
      from lb_board(p_game) b where b.k = me or b.k = any (coalesce(p_friends[1:20], '{}'))
        or (b.k = 'dev' and exists (select 1 from lb_devs d where d.oid = any (coalesce(p_friends[1:20], '{}'))))), '[]'::json));
end
$fn$;
grant execute on function lb_top(text, text, text[]) to anon;

-- "This is me": with the passcode, marks this phone's seal as the owner (on = false takes the mark off again).
create or replace function lb_claim(pass text, p_oid text, p_on boolean default true)
returns json language plpgsql security definer set search_path = public as $fn$
begin
  if not exists (select 1 from feedback_key k where k.pass = lb_claim.pass) then return json_build_object('ok', false, 'why', 'pass'); end if;
  if p_oid is null or length(p_oid) not between 4 and 64 then return json_build_object('ok', false, 'why', 'id'); end if;
  if p_on then insert into lb_devs (oid) values (p_oid) on conflict do nothing;
  else delete from lb_devs where oid = p_oid; end if;
  return json_build_object('ok', true);
end
$fn$;
grant execute on function lb_claim(text, text, boolean) to anon;

-- Take a score off a board, with the passcode. i is the row number the board shows.
create or replace function lb_remove(pass text, p_id bigint)
returns json language plpgsql security definer set search_path = public as $fn$
begin
  if not exists (select 1 from feedback_key k where k.pass = lb_remove.pass) then return json_build_object('ok', false, 'why', 'pass'); end if;
  update lb_scores set removed = true where id = p_id;
  return json_build_object('ok', found);
end
$fn$;
grant execute on function lb_remove(text, bigint) to anon;
