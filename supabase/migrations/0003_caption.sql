-- Optional caption on a splash claim. Only the attacker can set it, only while the claim is pending.
alter table soaked.eliminations add column if not exists caption text check (char_length(caption) <= 120);

create or replace function soaked.set_claim_caption(p_elim uuid, p_caption text)
returns void language plpgsql security definer set search_path = soaked, public as $$
begin
  update soaked.eliminations e set caption = nullif(btrim(left(p_caption, 120)), '')
   where e.id = p_elim and e.status = 'pending'
     and e.attacker_id = (select gp.id from soaked.game_players gp where gp.game_id = e.game_id and gp.user_id = auth.uid());
  if not found then raise exception 'not_allowed'; end if;
end $$;

revoke execute on function soaked.set_claim_caption(uuid, text) from public, anon;
grant execute on function soaked.set_claim_caption(uuid, text) to authenticated;
