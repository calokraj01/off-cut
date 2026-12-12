-- ════════════════════════════════════════════════════════════════════════
-- OFF-CUT — listing photo storage
-- Public-read bucket; each user may only write inside their own folder:
--   material-images/<auth.uid()>/<file>
-- Size and type limits are enforced by the bucket AND by the app server.
-- ════════════════════════════════════════════════════════════════════════

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('material-images', 'material-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy "listing photos are public"
  on storage.objects for select
  using (bucket_id = 'material-images');

create policy "students upload into their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'material-images'
    and (storage.foldername(name))[1] = auth.uid()::text
    and public.is_active_user()
  );

create policy "students delete their own photos"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'material-images'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_staff())
  );
