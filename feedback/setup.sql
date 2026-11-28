-- Pikku Norppa feedback. Run this once in Supabase: SQL Editor > New query > paste > Run.
-- BEFORE running, change CHANGE-ME-TO-YOUR-OWN-WORD below to a passcode only you know (you type it on the feedback page).

create table if not exists feedback (
  id bigint generated always as identity primary key,
  created_at timestamptz default now(),
  player_id text,
  kind text,
  message text not null,
  lang text,
  version text,
  level int,
  dev boolean
);
alter table feedback enable row level security;

drop policy if exists "anyone can send feedback" on feedback;
create policy "anyone can send feedback" on feedback for insert to anon with check (
  char_length(message) between 3 and 1000
  and (kind is null or kind in ('bug', 'idea', 'other', 'found'))
  and (lang is null or lang in ('en', 'fi'))
  and (player_id is null or char_length(player_id) <= 64)
  and (version is null or char_length(version) <= 40)
);
-- no select policy: the public key can add notes but never read them

drop table if exists feedback_key;
create table feedback_key (pass text not null);
alter table feedback_key enable row level security;
insert into feedback_key values ('CHANGE-ME-TO-YOUR-OWN-WORD');

-- Reading goes through this function, which needs the passcode
create or replace function get_feedback(pass text)
returns json
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if not exists (select 1 from feedback_key k where k.pass = get_feedback.pass) then
    raise exception 'wrong passcode';
  end if;
  return coalesce((select json_agg(f order by f.created_at desc) from (select * from feedback order by created_at desc limit 500) f), '[]'::json);
end
$fn$;
grant execute on function get_feedback(text) to anon;
