-- Jalankan sekali di Supabase: SQL Editor > New query > tempel > Run
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', true, 5242880, array['image/jpeg'])
on conflict (id) do nothing;

-- Tamu hanya boleh mengunggah dan melihat. Tidak boleh mengubah atau menghapus.
create policy "tamu unggah foto" on storage.objects
  for insert to anon with check (bucket_id = 'foto');
create policy "tamu lihat foto" on storage.objects
  for select to anon using (bucket_id = 'foto');
