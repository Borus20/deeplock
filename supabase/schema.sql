-- World leaderboard for DEEPLOCK, with server-side anti-cheat.
-- Run this whole file once in the Supabase SQL editor (Dashboard → SQL Editor → New query → Run).
-- It is safe to run again after an update. Every object has a dl_ prefix, so it can share a Supabase
-- project with other games without touching their tables.
--
-- How it works
--   The browser can't write to the scores table. It can only call three functions:
--     dl_start_run()       when a run starts: the server notes the time.
--     dl_checkpoint_run()  after every shift: the server checks that the shift really took
--                          as long as a shift lasts, and that the credits earned are physically possible.
--     dl_submit_score()    at game over: final checks, then the score goes on the board.
--   Nobody can edit or delete scores through the API. Only you can, here in the dashboard.
--
-- Fair to great players
--   Limits are hard physical limits taken from the game rules (fastest possible diver flow,
--   maximum combo, current surge, anglerfish plush, a golden Pearl Courier every single time),
--   so no human score can ever exceed them. Suspicious runs are never deleted: they are flagged
--   and hidden until you review them.
--   To review:      select * from dl_scores where flagged order by score desc;
--   To approve one: update dl_scores set flagged = false where id = <id>;

-- ---------------------------------------------------------------- game constants (keep in sync)
-- src/game/data.ts  shiftSeconds = 75 + min(shift, 12) * 4; a current surge makes a shift 0.7x as long.
--                   GAP_SECONDS = 1.2 between divers + CYCLE_SECONDS = 1.6 while the lock cycles,
--                   so a new diver can be judged at most every 2.8 s (2.5 here, as a margin).
--                   Best case per diver: golden admit = 10 base + 3x tip = 40,
--                   x2 surge x1.3 plush x4 combo x1.5 speed  =>  624 credits at the very most.
create or replace function public.dl_shift_seconds(n int) returns numeric
language sql immutable as $$ select (75 + least(n, 12) * 4)::numeric $$;

create or replace function public.dl_max_per_visitor() returns numeric
language sql immutable as $$ select 624::numeric $$;

create or replace function public.dl_min_cycle() returns numeric
language sql immutable as $$ select 2.5::numeric $$; -- seconds per diver, with a margin below 2.8

-- Most a perfect player could earn in one shift / in a given number of real seconds.
create or replace function public.dl_max_shift(n int) returns numeric
language sql immutable as $$
  select (dl_shift_seconds(n) / dl_min_cycle() + 2) * dl_max_per_visitor()
$$;

create or replace function public.dl_max_seconds(s numeric) returns numeric
language sql immutable as $$
  select (greatest(s, 0) / dl_min_cycle() + 2) * dl_max_per_visitor()
$$;

-- Sums over a range of shifts (a, b], used when a shift report got lost on a flaky connection.
create or replace function public.dl_seconds_between(a int, b int) returns numeric
language sql immutable as $$ select coalesce(sum(dl_shift_seconds(n)), 0) from generate_series(a + 1, b) n $$;

create or replace function public.dl_max_between(a int, b int) returns numeric
language sql immutable as $$ select coalesce(sum(dl_max_shift(n)), 0) from generate_series(a + 1, b) n $$;

-- ---------------------------------------------------------------- tables
create table if not exists public.dl_runs (
  id          uuid        primary key default gen_random_uuid(),
  client_id   text        not null check (char_length(client_id) between 8 and 64),
  ip_hash     text,
  started_at  timestamptz not null default now(),
  last_shift  integer     not null default 0,
  last_score  integer     not null default 0,
  last_at     timestamptz not null default now(),
  submitted   boolean     not null default false,
  flags       text[]      not null default '{}'
);
create index if not exists dl_runs_client_idx on public.dl_runs (client_id, started_at desc);
create index if not exists dl_runs_ip_idx on public.dl_runs (ip_hash, started_at desc);

create table if not exists public.dl_scores (
  id          bigint generated always as identity primary key,
  name        text        not null check (char_length(name) between 1 and 16),
  score       integer     not null check (score >= 0),
  shift       integer     not null check (shift between 0 and 1000),
  client_id   text        not null check (char_length(client_id) between 8 and 64),
  created_at  timestamptz not null default now()
);
alter table public.dl_scores add column if not exists run_id     uuid references public.dl_runs (id);
alter table public.dl_scores add column if not exists duration_s integer;
alter table public.dl_scores add column if not exists flagged    boolean not null default false;
alter table public.dl_scores add column if not exists flags      text[]  not null default '{}';
alter table public.dl_scores add column if not exists ip_hash    text;
alter table public.dl_scores add column if not exists country    text check (country ~ '^[A-Z]{2}$');
create unique index if not exists dl_scores_run_uidx on public.dl_scores (run_id);
create index if not exists dl_scores_week_idx on public.dl_scores (created_at desc, score desc);
create index if not exists dl_scores_score_idx on public.dl_scores (score desc);
create index if not exists dl_scores_country_idx on public.dl_scores (country, score desc);

-- ---------------------------------------------------------------- access rules
alter table public.dl_runs enable row level security;   -- no policies: the browser can't touch runs at all
alter table public.dl_scores enable row level security;

drop policy if exists "dl scores are public" on public.dl_scores;
create policy "dl scores are public" on public.dl_scores for select using (not flagged);

revoke all on public.dl_runs from anon, authenticated;
revoke all on public.dl_scores from anon, authenticated;
grant select (id, name, score, shift, client_id, created_at, country) on public.dl_scores to anon, authenticated;
grant select on public.dl_scores to service_role; -- for the backup job

-- ---------------------------------------------------------------- helpers
create or replace function public.dl_ip_hash() returns text
language sql stable as $$
  select md5(coalesce(split_part(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ',', 1), '')
             || 'deeplock')
$$;

-- Country of the player, with no questions asked: the CDN in front of Supabase tells us the country of
-- the request's IP (only the two-letter code is kept, never the IP). If it doesn't, use the browser's
-- guess from its time zone.
create or replace function public.dl_country(p_hint text) returns text
language plpgsql stable as $$
declare
  v text := upper(coalesce(current_setting('request.headers', true)::json ->> 'cf-ipcountry', ''));
begin
  if v ~ '^[A-Z]{2}$' and v not in ('XX', 'T1') then return v; end if;
  v := upper(coalesce(p_hint, ''));
  if v ~ '^[A-Z]{2}$' then return v; end if;
  return null;
end $$;

-- ---------------------------------------------------------------- 1. start a run
create or replace function public.dl_start_run(p_client text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_ip text := dl_ip_hash();
  v_id uuid;
begin
  if p_client is null or char_length(p_client) not between 8 and 64 then
    raise exception 'bad client';
  end if;
  -- Generous limits: a human starts at most a few runs a minute.
  if (select count(*) from dl_runs where client_id = p_client and started_at > now() - interval '1 hour') >= 60
     or (select count(*) from dl_runs where ip_hash = v_ip and started_at > now() - interval '1 hour') >= 200 then
    raise exception 'rate limited';
  end if;
  insert into dl_runs (client_id, ip_hash) values (p_client, v_ip) returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------- 2. after every shift
create or replace function public.dl_checkpoint_run(p_run uuid, p_shift int, p_score int) returns void
language plpgsql security definer set search_path = public as $$
declare
  r dl_runs%rowtype;
  v_elapsed numeric;
  v_flags text[] := '{}';
begin
  select * into r from dl_runs where id = p_run for update;
  if not found or r.submitted then raise exception 'bad run'; end if;
  -- Normally p_shift = last_shift + 1; a report lost on a bad connection just means more shifts at once.
  if p_shift <= r.last_shift or p_shift > 1000 then raise exception 'bad shift'; end if;

  v_elapsed := extract(epoch from now() - r.last_at);
  -- Shifts can't be shorter than their clock (current surge: 0.7x), minus 10% for network delays.
  if v_elapsed < dl_seconds_between(r.last_shift, p_shift) * 0.7 * 0.9 then v_flags := array_append(v_flags, 'fast_shift'); end if;
  if p_score < r.last_score then v_flags := array_append(v_flags, 'score_went_down'); end if;
  if p_score - r.last_score > least(dl_max_between(r.last_shift, p_shift), dl_max_seconds(v_elapsed)) then
    v_flags := array_append(v_flags, 'impossible_shift');
  end if;

  update dl_runs
     set last_shift = p_shift, last_score = p_score, last_at = now(), flags = flags || v_flags
   where id = p_run;
end $$;

-- ---------------------------------------------------------------- 3. game over
-- p_stats: {"decisions": int, "rt": [reaction times in ms], "untrusted": int, "webdriver": bool}
-- Returns {"status": "ok" | "review", "country": "RU" | null}.
create or replace function public.dl_submit_score(p_run uuid, p_name text, p_score int, p_shift int, p_stats jsonb,
                                               p_country text default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  r dl_runs%rowtype;
  v_elapsed numeric;
  v_total numeric;
  v_flags text[];
  v_name text := btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>]', '', 'g'));
  v_decisions int := coalesce((p_stats ->> 'decisions')::int, 0);
  v_n int;
  v_median numeric;
  v_sd numeric;
  v_country text := dl_country(p_country);
begin
  -- The database was asleep or unreachable when this run started, so its clock never ran.
  -- Keep the score anyway, hidden until the owner reviews it.
  if p_run is null then
    if (select count(*) from dl_scores where ip_hash = dl_ip_hash() and created_at > now() - interval '15 seconds') > 0 then
      raise exception 'rate limited';
    end if;
    if char_length(v_name) not between 1 and 16 then v_name := 'anon'; end if;
    insert into dl_scores (name, score, shift, client_id, flagged, flags, ip_hash, country)
    values (v_name, greatest(p_score, 0), greatest(least(p_shift, 1000), 0),
            left(coalesce(nullif(p_stats ->> 'client', ''), 'unknown-client'), 64), true, '{no_server_clock}', dl_ip_hash(), v_country);
    return jsonb_build_object('status', 'review', 'country', v_country);
  end if;
  select * into r from dl_runs where id = p_run for update;
  if not found or r.submitted then raise exception 'bad run'; end if;
  if char_length(v_name) not between 1 and 16 then v_name := 'anon'; end if;
  if p_shift < r.last_shift or p_shift > 1000 then raise exception 'bad shift'; end if;
  if (select count(*) from dl_scores where ip_hash = r.ip_hash and created_at > now() - interval '15 seconds') > 0 then
    raise exception 'rate limited';
  end if;

  v_flags := r.flags;
  v_elapsed := extract(epoch from now() - r.last_at);
  v_total := extract(epoch from now() - r.started_at);

  -- Credits in the last, unfinished shift must fit in the time it actually lasted.
  if p_score < r.last_score then v_flags := array_append(v_flags, 'score_went_down'); end if;
  if p_score - r.last_score > least(dl_max_between(r.last_shift, greatest(p_shift, r.last_shift + 1)), dl_max_seconds(v_elapsed)) then
    v_flags := array_append(v_flags, 'impossible_last_shift');
  end if;
  -- Every credit comes from a decision.
  if p_score > v_decisions * dl_max_per_visitor() then v_flags := array_append(v_flags, 'more_credits_than_divers'); end if;
  if v_decisions > v_total / dl_min_cycle() + 2 then v_flags := array_append(v_flags, 'too_many_divers'); end if;

  -- Bot signals. Humans need time to read papers and are never metronome-steady.
  select count(*), percentile_cont(0.5) within group (order by x), stddev_samp(x)
    into v_n, v_median, v_sd
    from (select (jsonb_array_elements_text(coalesce(p_stats -> 'rt', '[]'::jsonb)))::numeric as x) t;
  if v_n >= 20 and v_median < 350 then v_flags := array_append(v_flags, 'inhuman_speed'); end if;
  if v_n >= 20 and v_sd < 80 then v_flags := array_append(v_flags, 'robotic_timing'); end if;
  if coalesce((p_stats ->> 'untrusted')::int, 0) > 0 then v_flags := array_append(v_flags, 'synthetic_input'); end if;
  if coalesce((p_stats ->> 'webdriver')::boolean, false) then v_flags := array_append(v_flags, 'automation'); end if;

  insert into dl_scores (name, score, shift, client_id, run_id, duration_s, flagged, flags, ip_hash, country)
  values (v_name, greatest(p_score, 0), p_shift, r.client_id, p_run, v_total::int,
          cardinality(v_flags) > 0, v_flags, r.ip_hash, v_country);
  update dl_runs set submitted = true, flags = v_flags where id = p_run;
  return jsonb_build_object('status', case when cardinality(v_flags) > 0 then 'review' else 'ok' end,
                            'country', v_country);
end $$;

revoke all on function public.dl_start_run(text) from public;
revoke all on function public.dl_checkpoint_run(uuid, int, int) from public;
revoke all on function public.dl_submit_score(uuid, text, int, int, jsonb, text) from public;
grant execute on function public.dl_start_run(text) to anon, authenticated;
grant execute on function public.dl_checkpoint_run(uuid, int, int) to anon, authenticated;
grant execute on function public.dl_submit_score(uuid, text, int, int, jsonb, text) to anon, authenticated;
