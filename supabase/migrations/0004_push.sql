-- Phone push notifications.
-- Every row in soaked.notifications is also sent as a web push to that player's phones.
-- The database calls the site's /api/push route through pg_net (URL in Vault as soaked_push_url).
-- It sends only a random one-time outbox id. The route trades that id for the message once,
-- so there is no shared secret, and a guessed or replayed id gets nothing.

create extension if not exists pg_net;

create table soaked.push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references soaked.profiles (id) on delete cascade,
  p256dh text not null,
  auth text not null,
  lang text not null default 'he' check (lang in ('he', 'en')),
  created_at timestamptz not null default now()
);
create index on soaked.push_subscriptions (user_id);
alter table soaked.push_subscriptions enable row level security;
-- No policies and no grants: players only touch this table through the functions below.
revoke all on soaked.push_subscriptions from anon, authenticated;

-- Save this phone for the signed-in player. A phone that moves to another account moves with it.
create or replace function soaked.save_push(p_endpoint text, p_p256dh text, p_auth text, p_lang text)
returns void language plpgsql security definer set search_path = soaked as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 then raise exception 'not_allowed'; end if;
  insert into soaked.push_subscriptions (endpoint, user_id, p256dh, auth, lang)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, case when p_lang = 'en' then 'en' else 'he' end)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, lang = excluded.lang;
end $$;

create or replace function soaked.drop_push(p_endpoint text)
returns void language sql security definer set search_path = soaked as $$
  delete from soaked.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

revoke execute on function soaked.save_push(text, text, text, text) from public, anon;
revoke execute on function soaked.drop_push(text) from public, anon;
grant execute on function soaked.save_push(text, text, text, text) to authenticated;
grant execute on function soaked.drop_push(text) to authenticated;

create table soaked.push_outbox (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references soaked.profiles (id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  taken_at timestamptz
);
alter table soaked.push_outbox enable row level security;
revoke all on soaked.push_outbox from anon, authenticated;

create or replace function soaked.push_on_notification() returns trigger
language plpgsql security definer set search_path = soaked as $$
declare
  v_url text;
  v_id uuid;
begin
  if not exists (select 1 from soaked.push_subscriptions where user_id = new.user_id) then return new; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'soaked_push_url';
  if v_url is null then return new; end if;
  delete from soaked.push_outbox where created_at < now() - interval '1 day';
  insert into soaked.push_outbox (user_id, payload)
  values (new.user_id, jsonb_build_object(
    'kind', new.kind, 'body', new.body, 'game_id', new.game_id,
    'game_name', (select name from soaked.games where id = new.game_id)))
  returning id into v_id;
  perform net.http_post(url := v_url, body := jsonb_build_object('id', v_id),
    headers := jsonb_build_object('Content-Type', 'application/json'));
  return new;
exception when others then
  return new; -- a push problem must never block the game itself
end $$;

-- The push route trades an outbox id for the message and the phones to send it to. Works once, for 10 minutes.
create or replace function soaked.take_push(p_id uuid) returns jsonb
language plpgsql security definer set search_path = soaked as $$
declare
  v_user uuid;
  v_payload jsonb;
begin
  update soaked.push_outbox set taken_at = now()
   where id = p_id and taken_at is null and created_at > now() - interval '10 minutes'
   returning user_id, payload into v_user, v_payload;
  if v_user is null then return null; end if;
  return v_payload || jsonb_build_object('subs', (
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth, 'lang', lang)), '[]')
      from soaked.push_subscriptions where user_id = v_user));
end $$;

-- The route reports phones that unsubscribed or expired. Only for the player of a fresh outbox id.
create or replace function soaked.push_gone(p_id uuid, p_endpoints text[]) returns void
language sql security definer set search_path = soaked as $$
  delete from soaked.push_subscriptions s
   using soaked.push_outbox o
   where o.id = p_id and o.created_at > now() - interval '10 minutes'
     and s.user_id = o.user_id and s.endpoint = any (p_endpoints);
$$;

revoke execute on function soaked.take_push(uuid) from public;
revoke execute on function soaked.push_gone(uuid, text[]) from public;
grant execute on function soaked.take_push(uuid) to anon, authenticated;
grant execute on function soaked.push_gone(uuid, text[]) to anon, authenticated;

revoke execute on function soaked.push_on_notification() from public, anon, authenticated;

create trigger push_after_notification
  after insert on soaked.notifications
  for each row execute function soaked.push_on_notification();

-- The push route connects with the publishable key. anon has no table grants in soaked,
-- and can execute only take_push and push_gone, so schema usage exposes nothing else.
grant usage on schema soaked to anon;
