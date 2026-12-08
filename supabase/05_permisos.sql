-- =====================================================================
--  BANCO DEL BOLO · Permisos explícitos de tablas
--  Ejecútalo DESPUÉS de 01 a 04. Se puede volver a ejecutar.
--
--  Los proyectos nuevos de Supabase ya no dan permisos automáticos sobre
--  las tablas del esquema public. Sin esto, la app y el script de la familia
--  reciben "permission denied for table ...".
--  Aquí solo se abre lo mínimo; RLS sigue decidiendo qué fila ve cada quien.
-- =====================================================================

grant usage on schema public to anon, authenticated, service_role;

-- service_role: solo la usa scripts/crear-familia.mjs desde tu compu (nunca va en la app)
grant all on all tables    in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Usuarios con sesión: leer (RLS filtra) y lo mínimo que el admin edita desde el panel
grant select on public.perfiles, public.juegos, public.movimientos, public.regalos,
                public.pujas, public.eventos, public.ajustes, public.invitaciones to authenticated;
grant insert, update, delete on public.juegos to authenticated;          -- RLS: solo admin
grant insert, delete         on public.regalos to authenticated;         -- RLS: solo admin
grant update (nombre, descripcion, emoji, imagen_url, precio_minimo, incremento_minimo, orden) on public.regalos to authenticated;
grant update (nombre_evento, segundos_subasta, antifrancotirador) on public.ajustes to authenticated;
grant update (nombre, apodo, emoji, foto_url, rol, participa) on public.perfiles to authenticated;
grant usage on all sequences in schema public to authenticated;

-- Sin sesión: nada de tablas (la pantalla de entrada usa la función directorio)
revoke all on all tables in schema public from anon;
grant execute on function public.directorio() to anon;
