-- =====================================================================
-- Banco del Bolo · fotos de la familia (Supabase Storage, plan gratis)
-- Corre esto DESPUÉS de 01_esquema.sql.
-- Crea el bucket "fotos": cualquiera con el link puede VER una foto
-- (así salen en la tele y en el login), pero solo el admin puede subir,
-- cambiar o borrar. La app achica cada foto a ~480 px antes de subirla,
-- así que 10 fotos pesan menos de 1 MB (el plan gratis trae 1 GB).
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists fotos_admin_ve     on storage.objects;
drop policy if exists fotos_admin_sube   on storage.objects;
drop policy if exists fotos_admin_cambia on storage.objects;
drop policy if exists fotos_admin_borra  on storage.objects;

create policy fotos_admin_ve     on storage.objects for select to authenticated using (bucket_id = 'fotos' and public.es_admin());
create policy fotos_admin_sube   on storage.objects for insert to authenticated with check (bucket_id = 'fotos' and public.es_admin());
create policy fotos_admin_cambia on storage.objects for update to authenticated using (bucket_id = 'fotos' and public.es_admin()) with check (bucket_id = 'fotos' and public.es_admin());
create policy fotos_admin_borra  on storage.objects for delete to authenticated using (bucket_id = 'fotos' and public.es_admin());
