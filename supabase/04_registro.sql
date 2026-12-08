-- =====================================================================
--  BANCO DEL BOLO · Registro por invitación
--  Ejecútalo DESPUÉS de 01, 02 y 03 (Supabase > SQL Editor > New query).
--  Se puede volver a ejecutar sin problema.
--
--  Cómo funciona:
--   1) scripts/crear-familia.mjs crea a cada quien con un código de invitación
--      al azar (no con un PIN) y lo guarda en `invitaciones`.
--   2) Solo el admin puede leer esos códigos: el panel los mete en el QR de cada quien.
--   3) La primera vez que alguien escanea su QR, la app le pide su emoji y su PIN.
--      Su PIN cambia la contraseña de su cuenta y `terminar_registro` borra
--      su invitación: el código ya no sirve y nadie más sabe su PIN.
-- =====================================================================

alter table public.perfiles add column if not exists registrado boolean not null default false;

create table if not exists public.invitaciones (
  perfil_id uuid primary key references public.perfiles(id) on delete cascade,
  codigo    text not null,
  creada_en timestamptz not null default now()
);
alter table public.invitaciones enable row level security;
drop policy if exists invitaciones_admin on public.invitaciones;
create policy invitaciones_admin on public.invitaciones for select to authenticated using (public.es_admin());
revoke all on public.invitaciones from anon, authenticated;
grant select on public.invitaciones to authenticated;   -- y RLS deja ver solo al admin

-- La persona con sesión elige su emoji y marca que ya puso su PIN.
-- (El PIN en sí lo cambia Supabase Auth desde la app: nunca pasa por estas tablas.)
create or replace function public.terminar_registro(p_emoji text)
returns void language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  e  text := btrim(coalesce(p_emoji, ''));
begin
  if yo is null then raise exception 'Primero entra con tu invitación'; end if;
  if e = '' or char_length(e) > 16 or e ~ '[A-Za-z0-9<>&"]' then raise exception 'Elige un emoji de la lista'; end if;
  update perfiles set emoji = e, registrado = true where id = yo;
  delete from invitaciones where perfil_id = yo;
end $$;
revoke all on function public.terminar_registro(text) from public, anon;
grant execute on function public.terminar_registro(text) to authenticated;

-- El directorio de la pantalla de entrada ahora dice quién ya se registró
drop function if exists public.directorio();
create function public.directorio()
returns table (usuario text, apodo text, emoji text, foto_url text, registrado boolean)
language sql stable security definer set search_path = public as $$
  select usuario, coalesce(apodo, nombre), emoji, foto_url, registrado from perfiles order by participa desc, nombre;
$$;
revoke all on function public.directorio() from public;
grant execute on function public.directorio() to anon, authenticated;
