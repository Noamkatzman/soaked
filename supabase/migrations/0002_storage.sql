-- Private proof bucket. Path: {game_id}/{user_id}/{file}. 50 MB cap, photos and short videos only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('soaked-proofs', 'soaked-proofs', false, 52428800,
        array['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do nothing;

create policy soaked_proofs_upload on storage.objects for insert to authenticated with check (
  bucket_id = 'soaked-proofs'
  and (storage.foldername(name))[2] = auth.uid()::text
  and soaked.is_member(((storage.foldername(name))[1])::uuid)
);

create policy soaked_proofs_read on storage.objects for select to authenticated using (
  bucket_id = 'soaked-proofs'
  and ((storage.foldername(name))[2] = auth.uid()::text or soaked.can_view_media(name))
);
