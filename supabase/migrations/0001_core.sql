-- SOAKED core schema. Lives in its own schema so it can share a Supabase project.
create schema if not exists soaked;
grant usage on schema soaked to authenticated, service_role;
-- Rule of the house: players never read target_assignments. Every game action
-- goes through a SECURITY DEFINER function below that checks the caller first.



-- ───────────────────────────── tables ─────────────────────────────

create table soaked.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  avatar_seed text not null default substr(md5(random()::text), 1, 8),
  is_bot boolean not null default false,
  created_at timestamptz not null default now()
);

create table soaked.games (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null check (char_length(name) between 1 and 60),
  host_id uuid not null references soaked.profiles (id),
  mode text not null check (mode in ('solo', 'duo', 'squad')),
  team_size int not null check (team_size between 1 and 8),
  status text not null default 'lobby' check (status in ('lobby', 'active', 'ended')),
  timezone text not null default 'UTC',
  starts_at timestamptz,
  ends_at timestamptz,
  started_at timestamptz,
  bounty_hours int not null default 72 check (bounty_hours between 1 and 720),
  safe_items text[] not null default '{}',
  entry_fee_cents int not null default 0 check (entry_fee_cents >= 0),
  pot_note text,
  winner_team_id uuid,
  is_demo boolean not null default false,
  created_at timestamptz not null default now()
);

create table soaked.teams (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  created_at timestamptz not null default now()
);
alter table soaked.games add constraint games_winner_fk foreign key (winner_team_id) references soaked.teams (id);

create table soaked.game_players (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  user_id uuid not null references soaked.profiles (id) on delete cascade,
  team_id uuid not null references soaked.teams (id) on delete cascade,
  role text not null default 'player' check (role in ('player', 'mod', 'admin')),
  alive boolean not null default true,
  eliminated_at timestamptz,
  last_splash_at timestamptz,
  location_mode text not null default 'off' check (location_mode in ('off', 'fuzzy', 'exact_on_bounty')),
  joined_at timestamptz not null default now(),
  unique (game_id, user_id)
);
create index on soaked.game_players (team_id);

-- The secret ring. One active row per alive team: hunter_team hunts target_team.
create table soaked.target_assignments (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  hunter_team_id uuid not null references soaked.teams (id) on delete cascade,
  target_team_id uuid not null references soaked.teams (id) on delete cascade,
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  check (hunter_team_id <> target_team_id)
);
create unique index target_one_active_hunter on soaked.target_assignments (game_id, hunter_team_id) where ended_at is null;
create unique index target_one_active_target on soaked.target_assignments (game_id, target_team_id) where ended_at is null;

create table soaked.eliminations (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  attacker_id uuid not null references soaked.game_players (id) on delete cascade,
  victim_id uuid not null references soaked.game_players (id) on delete cascade,
  reason text not null check (reason in ('target', 'bounty', 'purge')),
  media_path text,
  media_type text check (media_type in ('photo', 'video')),
  occurred_at timestamptz not null,
  lat double precision,
  lng double precision,
  status text not null default 'pending' check (status in ('pending', 'disputed', 'approved', 'rejected')),
  resolved_by uuid references soaked.profiles (id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index one_open_claim_per_victim on soaked.eliminations (victim_id) where status in ('pending', 'disputed');

create table soaked.disputes (
  id uuid primary key default gen_random_uuid(),
  elimination_id uuid not null unique references soaked.eliminations (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 500),
  created_at timestamptz not null default now()
);

create table soaked.safe_rules (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  kind text not null check (kind in ('hours', 'zone')),
  label text not null,
  days smallint[] not null default '{0,1,2,3,4,5,6}', -- 0 = Sunday
  start_time time,
  end_time time,
  lat double precision,
  lng double precision,
  radius_m int check (radius_m between 10 and 5000),
  check ((kind = 'hours' and start_time is not null and end_time is not null)
      or (kind = 'zone' and lat is not null and lng is not null and radius_m is not null))
);

create table soaked.purge_events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null check (ends_at > starts_at),
  created_by uuid references soaked.profiles (id),
  created_at timestamptz not null default now()
);

create table soaked.bounties (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  team_id uuid not null references soaked.teams (id) on delete cascade,
  reason text not null default 'inactive' check (reason in ('inactive', 'admin')),
  created_at timestamptz not null default now(),
  cleared_at timestamptz
);
create unique index one_open_bounty on soaked.bounties (team_id) where cleared_at is null;

create table soaked.feed_posts (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  elimination_id uuid not null unique references soaked.eliminations (id) on delete cascade,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table soaked.reactions (
  post_id uuid not null references soaked.feed_posts (id) on delete cascade,
  player_id uuid not null references soaked.game_players (id) on delete cascade,
  emoji text not null check (emoji in ('splash', 'fire', 'skull', 'laugh', 'cap')),
  primary key (post_id, player_id, emoji)
);

create table soaked.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references soaked.feed_posts (id) on delete cascade,
  player_id uuid not null references soaked.game_players (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  created_at timestamptz not null default now()
);

create table soaked.reports (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references soaked.feed_posts (id) on delete cascade,
  reporter_id uuid not null references soaked.game_players (id) on delete cascade,
  reason text not null check (char_length(reason) between 1 and 300),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  unique (post_id, reporter_id)
);

create table soaked.chat_messages (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references soaked.games (id) on delete cascade,
  team_id uuid references soaked.teams (id) on delete cascade, -- null = whole game
  player_id uuid not null references soaked.game_players (id) on delete cascade,
  kind text not null default 'chat' check (kind in ('chat', 'broadcast')),
  pinned boolean not null default false,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);
create index on soaked.chat_messages (game_id, created_at);

create table soaked.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references soaked.profiles (id) on delete cascade,
  game_id uuid references soaked.games (id) on delete cascade,
  kind text not null,
  body text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on soaked.notifications (user_id, created_at desc);

-- Exact positions. No policy lets anyone read this table; get_radar() blurs it.
create table soaked.player_locations (
  player_id uuid primary key references soaked.game_players (id) on delete cascade,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  updated_at timestamptz not null default now()
);

-- ───────────────────────────── helpers ─────────────────────────────

create or replace function soaked.handle_new_user() returns trigger
language plpgsql security definer set search_path = soaked as $$
begin
  insert into soaked.profiles (id, display_name, is_bot)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), split_part(coalesce(new.email, 'player'), '@', 1)),
    coalesce((new.raw_user_meta_data ->> 'is_bot')::boolean, false)
  );
  return new;
end $$;
create trigger soaked_on_auth_user_created after insert on auth.users
  for each row execute function soaked.handle_new_user();

create or replace function soaked.my_player(p_game uuid) returns soaked.game_players
language sql stable security definer set search_path = soaked as $$
  select * from soaked.game_players where game_id = p_game and user_id = auth.uid()
$$;

create or replace function soaked.is_member(p_game uuid) returns boolean
language sql stable security definer set search_path = soaked as $$
  select exists (select 1 from soaked.game_players where game_id = p_game and user_id = auth.uid())
$$;

create or replace function soaked.is_staff(p_game uuid) returns boolean
language sql stable security definer set search_path = soaked as $$
  select exists (select 1 from soaked.game_players where game_id = p_game and user_id = auth.uid() and role in ('mod', 'admin'))
      or exists (select 1 from soaked.games where id = p_game and host_id = auth.uid())
$$;

create or replace function soaked.my_team(p_game uuid) returns uuid
language sql stable security definer set search_path = soaked as $$
  select team_id from soaked.game_players where game_id = p_game and user_id = auth.uid()
$$;

create or replace function soaked.purge_on(p_game uuid, p_at timestamptz default now()) returns boolean
language sql stable security definer set search_path = soaked as $$
  select exists (select 1 from soaked.purge_events where game_id = p_game and p_at >= starts_at and p_at < ends_at)
$$;

create or replace function soaked.notify(p_user uuid, p_game uuid, p_kind text, p_body text) returns void
language sql security definer set search_path = soaked as $$
  insert into soaked.notifications (user_id, game_id, kind, body) values (p_user, p_game, p_kind, p_body)
$$;

create or replace function soaked.notify_team(p_team uuid, p_kind text, p_body text) returns void
language sql security definer set search_path = soaked as $$
  insert into soaked.notifications (user_id, game_id, kind, body)
  select gp.user_id, gp.game_id, p_kind, p_body from soaked.game_players gp where gp.team_id = p_team
$$;

create or replace function soaked.notify_staff(p_game uuid, p_kind text, p_body text) returns void
language sql security definer set search_path = soaked as $$
  insert into soaked.notifications (user_id, game_id, kind, body)
  select distinct u, p_game, p_kind, p_body from (
    select user_id as u from soaked.game_players where game_id = p_game and role in ('mod', 'admin')
    union select host_id from soaked.games where id = p_game
  ) s
$$;

create or replace function soaked.new_game_code() returns text
language plpgsql volatile set search_path = soaked as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    c := '';
    for i in 1..6 loop
      c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from soaked.games where code = c);
  end loop;
  return c;
end $$;

-- Remove a team from the ring if it has no one left. Closes the loop, ends the game at one team.
create or replace function soaked.close_ring_if_out(p_game uuid, p_team uuid) returns void
language plpgsql security definer set search_path = soaked as $$
declare
  v_hunter_row soaked.target_assignments;
  v_next uuid;
  v_left int;
begin
  if exists (select 1 from soaked.game_players where team_id = p_team and alive) then return; end if;

  select target_team_id into v_next from soaked.target_assignments
    where game_id = p_game and hunter_team_id = p_team and ended_at is null;
  select * into v_hunter_row from soaked.target_assignments
    where game_id = p_game and target_team_id = p_team and ended_at is null;

  update soaked.target_assignments set ended_at = now()
    where game_id = p_game and ended_at is null and (hunter_team_id = p_team or target_team_id = p_team);
  update soaked.bounties set cleared_at = now() where team_id = p_team and cleared_at is null;

  if v_hunter_row.id is not null and v_next is not null and v_next <> v_hunter_row.hunter_team_id then
    insert into soaked.target_assignments (game_id, hunter_team_id, target_team_id)
      values (p_game, v_hunter_row.hunter_team_id, v_next);
    perform soaked.notify_team(v_hunter_row.hunter_team_id, 'new_target', 'You have a new target. Open the app to reveal it.');
  end if;

  select count(distinct gp.team_id) into v_left from soaked.game_players gp where gp.game_id = p_game and gp.alive;
  if v_left <= 1 then
    update soaked.target_assignments set ended_at = now() where game_id = p_game and ended_at is null;
    update soaked.games set status = 'ended',
      winner_team_id = (select team_id from soaked.game_players where game_id = p_game and alive limit 1)
      where id = p_game;
  end if;
end $$;

-- Why p_attacker may splash p_victim at p_at, or null. Mirrors splashReason() in src/engine/ring.ts.
create or replace function soaked.splash_reason(p_attacker uuid, p_victim uuid, p_at timestamptz) returns text
language plpgsql stable security definer set search_path = soaked as $$
declare
  a soaked.game_players;
  v soaked.game_players;
  g soaked.games;
begin
  select * into a from soaked.game_players where id = p_attacker;
  select * into v from soaked.game_players where id = p_victim;
  if a.id is null or v.id is null or a.game_id <> v.game_id then return null; end if;
  if not a.alive or not v.alive or a.team_id = v.team_id then return null; end if;
  select * into g from soaked.games where id = a.game_id;
  if g.status <> 'active' then return null; end if;

  if exists (select 1 from soaked.target_assignments where game_id = g.id and ended_at is null
             and hunter_team_id = a.team_id and target_team_id = v.team_id) then
    return 'target';
  end if;
  if exists (select 1 from soaked.bounties where team_id = v.team_id and cleared_at is null) then
    return 'bounty';
  end if;
  if soaked.purge_on(g.id, p_at) then return 'purge'; end if;
  return null;
end $$;

-- True if p_at falls in a safe-hours window (purge overrides).
create or replace function soaked.in_safe_hours(p_game uuid, p_at timestamptz) returns boolean
language sql stable security definer set search_path = soaked as $$
  select not soaked.purge_on(p_game, p_at) and exists (
    select 1 from soaked.safe_rules r join soaked.games g on g.id = r.game_id
    where r.game_id = p_game and r.kind = 'hours'
      and extract(dow from (p_at at time zone g.timezone))::smallint = any (r.days)
      and (p_at at time zone g.timezone)::time >= r.start_time
      and (p_at at time zone g.timezone)::time < r.end_time
  )
$$;

create or replace function soaked.in_safe_zone(p_game uuid, p_lat double precision, p_lng double precision, p_at timestamptz) returns boolean
language sql stable security definer set search_path = soaked as $$
  select p_lat is not null and not soaked.purge_on(p_game, p_at) and exists (
    select 1 from soaked.safe_rules r
    where r.game_id = p_game and r.kind = 'zone'
      -- equirectangular distance is plenty for a few km
      and 6371000 * sqrt(power(radians(p_lng - r.lng) * cos(radians((p_lat + r.lat) / 2)), 2)
                       + power(radians(p_lat - r.lat), 2)) <= r.radius_m
  )
$$;

-- ───────────────────────────── game actions (RPC) ─────────────────────────────

create or replace function soaked.create_game(
  p_name text, p_mode text, p_team_size int default null, p_timezone text default 'UTC',
  p_bounty_hours int default 72, p_safe_items text[] default '{}', p_entry_fee_cents int default 0,
  p_team_name text default null
) returns soaked.games
language plpgsql security definer set search_path = soaked as $$
declare
  g soaked.games;
  t uuid;
  size int := case p_mode when 'solo' then 1 when 'duo' then 2 else coalesce(p_team_size, 4) end;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  insert into soaked.games (code, name, host_id, mode, team_size, timezone, bounty_hours, safe_items, entry_fee_cents)
    values (soaked.new_game_code(), p_name, auth.uid(), p_mode, size, p_timezone, p_bounty_hours, p_safe_items, p_entry_fee_cents)
    returning * into g;
  insert into soaked.teams (game_id, name)
    values (g.id, coalesce(nullif(trim(p_team_name), ''), (select display_name from soaked.profiles where id = auth.uid())))
    returning id into t;
  insert into soaked.game_players (game_id, user_id, team_id, role) values (g.id, auth.uid(), t, 'admin');
  return g;
end $$;

-- Join by code. Pass p_team to join a team, or p_team_name to start one. Solo always makes a new team.
create or replace function soaked.join_game(p_code text, p_team uuid default null, p_team_name text default null)
returns soaked.game_players
language plpgsql security definer set search_path = soaked as $$
declare
  g soaked.games;
  t uuid := p_team;
  gp soaked.game_players;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select * into g from soaked.games where code = upper(trim(p_code));
  if g.id is null then raise exception 'game_not_found'; end if;
  if g.status <> 'lobby' then raise exception 'game_already_started'; end if;
  select * into gp from soaked.game_players where game_id = g.id and user_id = auth.uid();
  if gp.id is not null then return gp; end if;

  if g.mode = 'solo' or t is null then
    insert into soaked.teams (game_id, name)
      values (g.id, coalesce(nullif(trim(p_team_name), ''), (select display_name from soaked.profiles where id = auth.uid())))
      returning id into t;
  else
    if not exists (select 1 from soaked.teams where id = t and game_id = g.id) then raise exception 'team_not_found'; end if;
    if (select count(*) from soaked.game_players where team_id = t) >= g.team_size then raise exception 'team_full'; end if;
  end if;

  insert into soaked.game_players (game_id, user_id, team_id) values (g.id, auth.uid(), t) returning * into gp;
  return gp;
end $$;

create or replace function soaked.start_game(p_game uuid) returns void
language plpgsql security definer set search_path = soaked as $$
declare
  g soaked.games;
  ring uuid[];
  n int;
begin
  select * into g from soaked.games where id = p_game for update;
  if g.id is null or g.host_id <> auth.uid() then raise exception 'not_host'; end if;
  if g.status <> 'lobby' then raise exception 'game_already_started'; end if;

  -- empty teams can't play
  delete from soaked.teams t where t.game_id = p_game and not exists (select 1 from soaked.game_players gp where gp.team_id = t.id);
  select array_agg(id order by gen_random_uuid()) into ring from soaked.teams where game_id = p_game;
  n := coalesce(array_length(ring, 1), 0);
  if n < 2 then raise exception 'need_two_teams'; end if;

  for i in 1..n loop
    insert into soaked.target_assignments (game_id, hunter_team_id, target_team_id)
      values (p_game, ring[i], ring[(i % n) + 1]);
  end loop;
  update soaked.games set status = 'active', started_at = now() where id = p_game;
  insert into soaked.notifications (user_id, game_id, kind, body)
    select user_id, p_game, 'game_started', 'The game is on. Reveal your target.' from soaked.game_players where game_id = p_game;
end $$;

-- The only way a player learns a target: their own team's, nothing else.
create or replace function soaked.get_my_target(p_game uuid)
returns table (team_id uuid, team_name text, players jsonb)
language plpgsql stable security definer set search_path = soaked as $$
declare
  me soaked.game_players := soaked.my_player(p_game);
begin
  if me.id is null or not me.alive then return; end if;
  return query
    select t.id, t.name,
      coalesce(jsonb_agg(jsonb_build_object('id', gp.id, 'name', pr.display_name, 'avatar', pr.avatar_seed, 'alive', gp.alive)
               order by pr.display_name) filter (where gp.alive), '[]'::jsonb)
    from soaked.target_assignments ta
    join soaked.teams t on t.id = ta.target_team_id
    join soaked.game_players gp on gp.team_id = t.id
    join soaked.profiles pr on pr.id = gp.user_id
    where ta.game_id = p_game and ta.hunter_team_id = me.team_id and ta.ended_at is null
    group by t.id, t.name;
end $$;

create or replace function soaked.submit_elimination(
  p_game uuid, p_victim uuid, p_occurred_at timestamptz, p_media_path text default null,
  p_media_type text default null, p_lat double precision default null, p_lng double precision default null
) returns soaked.eliminations
language plpgsql security definer set search_path = soaked as $$
declare
  me soaked.game_players := soaked.my_player(p_game);
  why text;
  e soaked.eliminations;
begin
  if me.id is null then raise exception 'not_in_game'; end if;
  if p_occurred_at > now() + interval '2 minutes' then raise exception 'time_in_future'; end if;
  if p_occurred_at < now() - interval '24 hours' then raise exception 'too_old'; end if;
  if p_occurred_at < (select started_at from soaked.games where id = p_game) then raise exception 'before_game_start'; end if;
  if p_media_path is not null and p_media_path not like p_game::text || '/' || auth.uid()::text || '/%' then
    raise exception 'bad_media_path';
  end if;

  why := soaked.splash_reason(me.id, p_victim, p_occurred_at);
  if why is null then raise exception 'not_your_target'; end if;
  if soaked.in_safe_hours(p_game, p_occurred_at) then raise exception 'safe_hours'; end if;
  if soaked.in_safe_zone(p_game, p_lat, p_lng, p_occurred_at) then raise exception 'safe_zone'; end if;
  if exists (select 1 from soaked.eliminations where victim_id = p_victim and status in ('pending', 'disputed')) then
    raise exception 'claim_already_open';
  end if;

  insert into soaked.eliminations (game_id, attacker_id, victim_id, reason, media_path, media_type, occurred_at, lat, lng)
    values (p_game, me.id, p_victim, why, p_media_path, p_media_type, p_occurred_at, p_lat, p_lng)
    returning * into e;
  perform soaked.notify((select user_id from soaked.game_players where id = p_victim), p_game, 'claim',
    'Someone says they soaked you. Confirm or dispute it.');
  return e;
end $$;

-- Internal: apply an approved splash. Not callable by clients.
create or replace function soaked.apply_elimination(p_elim uuid, p_by uuid) returns void
language plpgsql security definer set search_path = soaked as $$
declare
  e soaked.eliminations;
  v soaked.game_players;
begin
  select * into e from soaked.eliminations where id = p_elim for update;
  select * into v from soaked.game_players where id = e.victim_id for update;
  if not v.alive then
    update soaked.eliminations set status = 'rejected', resolved_by = p_by, resolved_at = now() where id = p_elim;
    return;
  end if;
  update soaked.eliminations set status = 'approved', resolved_by = p_by, resolved_at = now() where id = p_elim;
  update soaked.game_players set alive = false, eliminated_at = e.occurred_at where id = v.id;
  update soaked.game_players set last_splash_at = e.occurred_at
    where team_id = (select team_id from soaked.game_players where id = e.attacker_id);
  update soaked.bounties set cleared_at = now()
    where team_id = (select team_id from soaked.game_players where id = e.attacker_id) and cleared_at is null and reason = 'inactive';
  insert into soaked.feed_posts (game_id, elimination_id) values (e.game_id, e.id);
  perform soaked.close_ring_if_out(e.game_id, v.team_id);
end $$;

create or replace function soaked.respond_to_claim(p_elim uuid, p_accept boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = soaked as $$
declare
  e soaked.eliminations;
begin
  select * into e from soaked.eliminations where id = p_elim;
  if e.id is null or (select user_id from soaked.game_players where id = e.victim_id) <> auth.uid() then
    raise exception 'not_your_claim';
  end if;
  if e.status <> 'pending' then raise exception 'claim_closed'; end if;
  if p_accept then
    perform soaked.apply_elimination(p_elim, auth.uid());
  else
    if coalesce(trim(p_reason), '') = '' then raise exception 'reason_required'; end if;
    update soaked.eliminations set status = 'disputed' where id = p_elim;
    insert into soaked.disputes (elimination_id, reason) values (p_elim, p_reason);
    perform soaked.notify_staff(e.game_id, 'dispute', 'A splash was disputed. Review it in the mod queue.');
  end if;
end $$;

create or replace function soaked.resolve_claim(p_elim uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = soaked as $$
declare
  e soaked.eliminations;
begin
  select * into e from soaked.eliminations where id = p_elim;
  if e.id is null or not soaked.is_staff(e.game_id) then raise exception 'not_staff'; end if;
  if e.status not in ('pending', 'disputed') then raise exception 'claim_closed'; end if;
  if p_approve then
    perform soaked.apply_elimination(p_elim, auth.uid());
  else
    update soaked.eliminations set status = 'rejected', resolved_by = auth.uid(), resolved_at = now() where id = p_elim;
    perform soaked.notify((select user_id from soaked.game_players where id = e.attacker_id), e.game_id, 'claim_rejected',
      'A moderator rejected your splash claim.');
  end if;
end $$;

create or replace function soaked.leave_game(p_game uuid, p_player uuid default null) returns void
language plpgsql security definer set search_path = soaked as $$
declare
  target soaked.game_players;
begin
  if p_player is null then
    target := soaked.my_player(p_game);
  else
    if not soaked.is_staff(p_game) then raise exception 'not_staff'; end if;
    select * into target from soaked.game_players where id = p_player and game_id = p_game;
  end if;
  if target.id is null then raise exception 'not_in_game'; end if;
  if (select status from soaked.games where id = p_game) = 'lobby' then
    delete from soaked.game_players where id = target.id;
    delete from soaked.teams t where t.id = target.team_id and not exists (select 1 from soaked.game_players where team_id = t.id);
    return;
  end if;
  update soaked.game_players set alive = false, eliminated_at = now() where id = target.id and alive;
  update soaked.eliminations set status = 'rejected', resolved_at = now()
    where victim_id = target.id and status in ('pending', 'disputed');
  perform soaked.close_ring_if_out(p_game, target.team_id);
end $$;

create or replace function soaked.start_purge(p_game uuid, p_minutes int, p_starts_at timestamptz default now()) returns soaked.purge_events
language plpgsql security definer set search_path = soaked as $$
declare
  pe soaked.purge_events;
begin
  if not soaked.is_staff(p_game) then raise exception 'not_staff'; end if;
  if p_minutes not between 5 and 1440 then raise exception 'bad_length'; end if;
  insert into soaked.purge_events (game_id, starts_at, ends_at, created_by)
    values (p_game, p_starts_at, p_starts_at + make_interval(mins => p_minutes), auth.uid())
    returning * into pe;
  insert into soaked.chat_messages (game_id, player_id, kind, pinned, body)
    values (p_game, (soaked.my_player(p_game)).id, 'broadcast', true,
      'PURGE ' || to_char(p_starts_at at time zone (select timezone from soaked.games where id = p_game), 'Dy HH24:MI')
      || ' for ' || p_minutes || ' min. No safe zones, no safe items. Everyone is fair game.');
  insert into soaked.notifications (user_id, game_id, kind, body)
    select user_id, p_game, 'purge', 'Purge scheduled. Safe items and zones are off for ' || p_minutes || ' minutes.'
    from soaked.game_players where game_id = p_game and alive;
  return pe;
end $$;

create or replace function soaked.end_purge(p_game uuid) returns void
language plpgsql security definer set search_path = soaked as $$
begin
  if not soaked.is_staff(p_game) then raise exception 'not_staff'; end if;
  update soaked.purge_events set ends_at = now() where game_id = p_game and starts_at <= now() and ends_at > now();
  delete from soaked.purge_events where game_id = p_game and starts_at > now();
end $$;

create or replace function soaked.place_bounty(p_game uuid, p_team uuid) returns void
language plpgsql security definer set search_path = soaked as $$
begin
  if not soaked.is_staff(p_game) then raise exception 'not_staff'; end if;
  insert into soaked.bounties (game_id, team_id, reason) values (p_game, p_team, 'admin') on conflict do nothing;
  perform soaked.notify_team(p_team, 'bounty', 'A bounty is on your head. Anyone can soak you now.');
end $$;

-- Idempotent. Any member (or a cron) can run it: teams with no splash inside bounty_hours get a bounty.
create or replace function soaked.bounty_sweep(p_game uuid) returns int
language plpgsql security definer set search_path = soaked as $$
declare
  g soaked.games;
  n int := 0;
  r record;
begin
  if auth.uid() is not null and not soaked.is_member(p_game) then raise exception 'not_in_game'; end if;
  select * into g from soaked.games where id = p_game;
  if g.status <> 'active' then return 0; end if;
  for r in
    select gp.team_id from soaked.game_players gp
    where gp.game_id = p_game and gp.alive
    group by gp.team_id
    having coalesce(max(gp.last_splash_at), g.started_at) < now() - make_interval(hours => g.bounty_hours)
       and not exists (select 1 from soaked.bounties b where b.team_id = gp.team_id and b.cleared_at is null)
  loop
    insert into soaked.bounties (game_id, team_id) values (p_game, r.team_id);
    perform soaked.notify_team(r.team_id, 'bounty', 'No splash in ' || g.bounty_hours || 'h. You have a bounty: anyone can soak you.');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function soaked.set_location(p_game uuid, p_mode text, p_lat double precision default null, p_lng double precision default null)
returns void
language plpgsql security definer set search_path = soaked as $$
declare
  me soaked.game_players := soaked.my_player(p_game);
begin
  if me.id is null then raise exception 'not_in_game'; end if;
  update soaked.game_players set location_mode = p_mode where id = me.id;
  if p_mode = 'off' then
    delete from soaked.player_locations where player_id = me.id;
  elsif p_lat is not null and p_lng is not null then
    insert into soaked.player_locations (player_id, lat, lng) values (me.id, p_lat, p_lng)
      on conflict (player_id) do update set lat = excluded.lat, lng = excluded.lng, updated_at = now();
  end if;
end $$;

-- Radar: teammates and bounty teams, plus everyone during a purge. Positions snap to a ~450 m grid
-- unless the player chose exact_on_bounty and has a bounty. Never says who hunts whom.
create or replace function soaked.get_radar(p_game uuid)
returns table (player_id uuid, name text, kind text, lat double precision, lng double precision, exact boolean, updated_at timestamptz)
language plpgsql stable security definer set search_path = soaked as $$
declare
  me soaked.game_players := soaked.my_player(p_game);
  purge boolean := soaked.purge_on(p_game);
  grid constant double precision := 0.004;
begin
  if me.id is null or (select status from soaked.games where id = p_game) <> 'active' then return; end if;
  return query
    with pts as (
      select gp.id, pr.display_name, gp.team_id, gp.location_mode, l.lat, l.lng, l.updated_at,
        exists (select 1 from soaked.bounties b where b.team_id = gp.team_id and b.cleared_at is null) as has_bounty
      from soaked.game_players gp
      join soaked.player_locations l on l.player_id = gp.id
      join soaked.profiles pr on pr.id = gp.user_id
      where gp.game_id = p_game and gp.alive and gp.location_mode <> 'off' and gp.id <> me.id
        and l.updated_at > now() - interval '30 minutes'
    )
    select p.id, p.display_name,
      case when p.team_id = me.team_id then 'team' when p.has_bounty then 'bounty' else 'purge' end,
      case when p.has_bounty and p.location_mode = 'exact_on_bounty' then p.lat else round(p.lat / grid) * grid + grid / 2 end,
      case when p.has_bounty and p.location_mode = 'exact_on_bounty' then p.lng else round(p.lng / grid) * grid + grid / 2 end,
      p.has_bounty and p.location_mode = 'exact_on_bounty',
      date_trunc('minute', p.updated_at)
    from pts p
    where p.team_id = me.team_id or p.has_bounty or purge;
end $$;

-- Proof media is visible to: attacker, victim, staff, and everyone once approved.
create or replace function soaked.can_view_media(p_path text) returns boolean
language sql stable security definer set search_path = soaked as $$
  select exists (
    select 1 from soaked.eliminations e
    join soaked.game_players a on a.id = e.attacker_id
    join soaked.game_players v on v.id = e.victim_id
    where e.media_path = p_path
      and (a.user_id = auth.uid() or v.user_id = auth.uid() or soaked.is_staff(e.game_id)
           or (e.status = 'approved' and soaked.is_member(e.game_id)
               and not exists (select 1 from soaked.feed_posts f where f.elimination_id = e.id and f.hidden)))
  )
$$;

-- ───────────────────────────── row-level security ─────────────────────────────

alter table soaked.profiles enable row level security;
alter table soaked.games enable row level security;
alter table soaked.teams enable row level security;
alter table soaked.game_players enable row level security;
alter table soaked.target_assignments enable row level security;
alter table soaked.eliminations enable row level security;
alter table soaked.disputes enable row level security;
alter table soaked.safe_rules enable row level security;
alter table soaked.purge_events enable row level security;
alter table soaked.bounties enable row level security;
alter table soaked.feed_posts enable row level security;
alter table soaked.reactions enable row level security;
alter table soaked.comments enable row level security;
alter table soaked.reports enable row level security;
alter table soaked.chat_messages enable row level security;
alter table soaked.notifications enable row level security;
alter table soaked.player_locations enable row level security;

-- profiles: you, and anyone you share a game with
create policy profiles_read on soaked.profiles for select to authenticated using (
  id = auth.uid() or exists (
    select 1 from soaked.game_players a join soaked.game_players b on a.game_id = b.game_id
    where a.user_id = auth.uid() and b.user_id = profiles.id)
);
create policy profiles_update on soaked.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy games_read on soaked.games for select to authenticated using (soaked.is_member(id));
create policy games_update on soaked.games for update to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid());
create policy teams_read on soaked.teams for select to authenticated using (soaked.is_member(game_id));
create policy players_read on soaked.game_players for select to authenticated using (soaked.is_member(game_id));

-- The ring: staff only. No player policy exists on purpose.
create policy targets_staff_read on soaked.target_assignments for select to authenticated using (soaked.is_staff(game_id));

create policy elims_read on soaked.eliminations for select to authenticated using (
  soaked.is_staff(game_id)
  or (status = 'approved' and soaked.is_member(game_id))
  or exists (select 1 from soaked.game_players gp where gp.user_id = auth.uid() and gp.id in (attacker_id, victim_id))
);
create policy disputes_read on soaked.disputes for select to authenticated using (
  exists (select 1 from soaked.eliminations e join soaked.game_players gp on gp.id in (e.attacker_id, e.victim_id)
          where e.id = elimination_id and (gp.user_id = auth.uid() or soaked.is_staff(e.game_id)))
);

create policy safe_rules_read on soaked.safe_rules for select to authenticated using (soaked.is_member(game_id));
create policy safe_rules_write on soaked.safe_rules for all to authenticated
  using (soaked.is_staff(game_id)) with check (soaked.is_staff(game_id));
create policy purge_read on soaked.purge_events for select to authenticated using (soaked.is_member(game_id));
create policy bounties_read on soaked.bounties for select to authenticated using (soaked.is_member(game_id));

create policy feed_read on soaked.feed_posts for select to authenticated using (
  soaked.is_member(game_id) and (not hidden or soaked.is_staff(game_id)));
create policy feed_hide on soaked.feed_posts for update to authenticated
  using (soaked.is_staff(game_id)) with check (soaked.is_staff(game_id));

create policy reactions_read on soaked.reactions for select to authenticated using (
  exists (select 1 from soaked.feed_posts f where f.id = post_id and soaked.is_member(f.game_id)));
create policy reactions_write on soaked.reactions for insert to authenticated with check (
  exists (select 1 from soaked.game_players gp join soaked.feed_posts f on f.game_id = gp.game_id
          where gp.id = player_id and gp.user_id = auth.uid() and f.id = post_id));
create policy reactions_delete on soaked.reactions for delete to authenticated using (
  exists (select 1 from soaked.game_players gp where gp.id = player_id and gp.user_id = auth.uid()));

create policy comments_read on soaked.comments for select to authenticated using (
  exists (select 1 from soaked.feed_posts f where f.id = post_id and soaked.is_member(f.game_id)));
create policy comments_write on soaked.comments for insert to authenticated with check (
  exists (select 1 from soaked.game_players gp join soaked.feed_posts f on f.game_id = gp.game_id
          where gp.id = player_id and gp.user_id = auth.uid() and f.id = post_id));
create policy comments_delete on soaked.comments for delete to authenticated using (
  exists (select 1 from soaked.game_players gp where gp.id = player_id and gp.user_id = auth.uid())
  or exists (select 1 from soaked.feed_posts f where f.id = post_id and soaked.is_staff(f.game_id)));

create policy reports_write on soaked.reports for insert to authenticated with check (
  exists (select 1 from soaked.game_players gp join soaked.feed_posts f on f.game_id = gp.game_id
          where gp.id = reporter_id and gp.user_id = auth.uid() and f.id = post_id));
create policy reports_staff on soaked.reports for select to authenticated using (
  exists (select 1 from soaked.feed_posts f where f.id = post_id and soaked.is_staff(f.game_id)));
create policy reports_staff_update on soaked.reports for update to authenticated using (
  exists (select 1 from soaked.feed_posts f where f.id = post_id and soaked.is_staff(f.game_id)));

create policy chat_read on soaked.chat_messages for select to authenticated using (
  soaked.is_member(game_id) and (team_id is null or team_id = soaked.my_team(game_id) or soaked.is_staff(game_id)));
create policy chat_write on soaked.chat_messages for insert to authenticated with check (
  player_id = (soaked.my_player(game_id)).id
  and (team_id is null or team_id = soaked.my_team(game_id))
  and (kind = 'chat' or soaked.is_staff(game_id))
  and (not pinned or soaked.is_staff(game_id)));
create policy chat_pin on soaked.chat_messages for update to authenticated
  using (soaked.is_staff(game_id)) with check (soaked.is_staff(game_id));

create policy notifications_read on soaked.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_mark on soaked.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- player_locations: no policies at all. Only get_radar() reads it.

-- ───────────────────────────── grants ─────────────────────────────

grant all on all tables in schema soaked to service_role;
grant execute on all functions in schema soaked to service_role;
grant select, insert, delete on all tables in schema soaked to authenticated; -- RLS decides which rows
revoke all on soaked.target_assignments, soaked.player_locations from anon, authenticated;
-- Updates only touch the columns that are safe to change by hand; game state moves through RPCs.
revoke update on soaked.games, soaked.profiles, soaked.chat_messages, soaked.notifications,
  soaked.feed_posts, soaked.reports, soaked.game_players, soaked.eliminations from authenticated, anon;
grant update (name, starts_at, ends_at, timezone, bounty_hours, safe_items, entry_fee_cents, pot_note) on soaked.games to authenticated;
grant update (display_name, avatar_seed) on soaked.profiles to authenticated;
grant update (pinned) on soaked.chat_messages to authenticated;
grant update (read_at) on soaked.notifications to authenticated;
grant update (hidden) on soaked.feed_posts to authenticated;
grant update (status) on soaked.reports to authenticated;
grant select on soaked.target_assignments to authenticated; -- still filtered to staff by RLS

revoke execute on all functions in schema soaked from public, anon, authenticated;
grant execute on all functions in schema soaked to service_role;
grant execute on function
  soaked.create_game(text, text, int, text, int, text[], int, text),
  soaked.join_game(text, uuid, text),
  soaked.start_game(uuid),
  soaked.get_my_target(uuid),
  soaked.submit_elimination(uuid, uuid, timestamptz, text, text, double precision, double precision),
  soaked.respond_to_claim(uuid, boolean, text),
  soaked.resolve_claim(uuid, boolean),
  soaked.leave_game(uuid, uuid),
  soaked.start_purge(uuid, int, timestamptz),
  soaked.end_purge(uuid),
  soaked.place_bounty(uuid, uuid),
  soaked.bounty_sweep(uuid),
  soaked.set_location(uuid, text, double precision, double precision),
  soaked.get_radar(uuid),
  soaked.purge_on(uuid, timestamptz),
  -- used inside RLS policies, so the caller needs execute
  soaked.is_member(uuid), soaked.is_staff(uuid), soaked.my_team(uuid), soaked.my_player(uuid),
  soaked.can_view_media(text)
to authenticated;

-- live updates (Supabase Realtime honours RLS)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      soaked.chat_messages, soaked.feed_posts, soaked.eliminations, soaked.notifications,
      soaked.games, soaked.game_players, soaked.purge_events, soaked.bounties, soaked.reactions, soaked.comments;
  end if;
end $$;
