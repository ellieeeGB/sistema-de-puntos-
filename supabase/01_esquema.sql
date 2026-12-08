-- =====================================================================
--  BANCO DEL BOLO · Esquema para Supabase (plan Free)
--  Ejecuta este archivo completo en: Supabase > SQL Editor > New query
--
--  Ideas clave:
--   1) El saldo NUNCA se guarda: se calcula del libro de `movimientos`.
--   2) Nadie escribe directo en movimientos/pujas: solo funciones RPC
--      (SECURITY DEFINER) que validan todo dentro de la base de datos.
--   3) El ranking es "secreto": la función devuelve posiciones, nunca puntos.
--   4) "Árbitro" no es un rol fijo: es un permiso por juego (juegos.arbitro_id),
--      así un familiar puede arbitrar un juego y jugar los demás.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- TABLAS
-- ---------------------------------------------------------------------

create table if not exists public.perfiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  usuario    text not null unique check (usuario ~ '^[a-z0-9_-]{2,30}$'), -- va en el link ?u=
  nombre     text not null,
  apodo      text,
  emoji      text not null default '🎅',
  foto_url   text,                             -- foto real (Supabase Storage, bucket "fotos")
  rol        text not null default 'jugador' check (rol in ('admin','jugador','pantalla')),
  participa  boolean not null default true,   -- false = no sale en ranking ni puede pujar (ej. la TV)
  creado_en  timestamptz not null default now()
);

-- Si ya tenías la tabla de antes, esto le agrega la columna de la foto
alter table public.perfiles add column if not exists foto_url text;

create table if not exists public.juegos (
  id           bigint generated always as identity primary key,
  nombre       text not null,
  descripcion  text,
  emoji        text not null default '🎲',
  arbitro_id   uuid references public.perfiles(id),
  estado       text not null default 'pendiente' check (estado in ('pendiente','en_curso','terminado')),
  tabla_puntos jsonb not null default '{"1":10,"2":6,"3":3}',
  orden        int not null default 0,
  creado_en    timestamptz not null default now()
);

-- LIBRO DE TRANSACCIONES: no se edita ni se borra. Solo se "anula" con rastro.
create table if not exists public.movimientos (
  id          bigint generated always as identity primary key,
  perfil_id   uuid not null references public.perfiles(id),
  juego_id    bigint references public.juegos(id),
  regalo_id   bigint,
  tipo        text not null check (tipo in ('premio','compra','ajuste','bono','impuesto')),
  puntos      int not null check (puntos <> 0),
  nota        text,
  creado_por  uuid references public.perfiles(id),
  creado_en   timestamptz not null default clock_timestamp(),
  anulado     boolean not null default false,
  anulado_por uuid references public.perfiles(id),
  anulado_en  timestamptz,
  motivo_anulacion text
);
create index if not exists movimientos_perfil_idx on public.movimientos(perfil_id) where not anulado;

create table if not exists public.regalos (
  id                bigint generated always as identity primary key,
  nombre            text not null,
  descripcion       text,          -- la "pista" misteriosa
  emoji             text not null default '🎁',
  imagen_url        text,
  precio_minimo     int not null default 1 check (precio_minimo > 0),
  incremento_minimo int not null default 1 check (incremento_minimo > 0),
  estado            text not null default 'oculto' check (estado in ('oculto','disponible','subasta_abierta','vendido')),
  cierra_en         timestamptz,   -- cuenta regresiva (opcional)
  ganador_id        uuid references public.perfiles(id),
  precio_final      int,
  orden             int not null default 0,
  creado_en         timestamptz not null default now()
);
alter table public.movimientos
  drop constraint if exists movimientos_regalo_fk,
  add constraint movimientos_regalo_fk foreign key (regalo_id) references public.regalos(id);

create table if not exists public.pujas (
  id         bigint generated always as identity primary key,
  regalo_id  bigint not null references public.regalos(id),
  perfil_id  uuid not null references public.perfiles(id),
  monto      int not null check (monto > 0),
  creado_en  timestamptz not null default clock_timestamp()
);
create index if not exists pujas_regalo_idx on public.pujas(regalo_id, monto desc);

-- Feed público de la noche (para la TV). Nunca incluye saldos.
create table if not exists public.eventos (
  id        bigint generated always as identity primary key,
  tipo      text not null,
  emoji     text not null default '✨',
  mensaje   text not null,
  creado_en timestamptz not null default clock_timestamp()
);

-- Ajustes generales (una sola fila)
create table if not exists public.ajustes (
  id                 int primary key default 1 check (id = 1),
  nombre_evento      text not null default 'Nochebuena en familia',
  segundos_subasta   int  not null default 60,
  antifrancotirador  int  not null default 10,  -- si alguien puja en los últimos N s, el reloj se extiende N s
  revelado           boolean not null default false  -- true = se publica el Navidad Wrapped
);
insert into public.ajustes (id) values (1) on conflict do nothing;

-- ---------------------------------------------------------------------
-- FUNCIONES AUXILIARES (privadas)
-- ---------------------------------------------------------------------

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'admin');
$$;

create or replace function public._nombre(p uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(apodo, nombre) from perfiles where id = p;
$$;

-- Puntos totales del libro (sin anulados)
create or replace function public._saldo_total(p uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(puntos), 0)::int from movimientos where perfil_id = p and not anulado;
$$;

-- Puntos "apartados": pujas que esa persona va ganando en subastas abiertas
create or replace function public._comprometido(p uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(sum(top.monto), 0)::int
  from regalos r
  cross join lateral (
    select perfil_id, monto from pujas
    where regalo_id = r.id order by monto desc, creado_en asc limit 1
  ) top
  where r.estado = 'subasta_abierta' and top.perfil_id = p;
$$;

create or replace function public._evento(p_tipo text, p_emoji text, p_mensaje text) returns void
language sql security definer set search_path = public as $$
  insert into eventos (tipo, emoji, mensaje) values (p_tipo, p_emoji, p_mensaje);
$$;

-- ---------------------------------------------------------------------
-- VISTA DE SALDOS (security_invoker: respeta RLS → cada quien ve solo el suyo,
-- el admin ve todos)
-- ---------------------------------------------------------------------
create or replace view public.saldos with (security_invoker = true) as
select p.id as perfil_id,
       coalesce(sum(m.puntos) filter (where not m.anulado), 0)::int as total
from perfiles p
join movimientos m on m.perfil_id = p.id
group by p.id;

-- ---------------------------------------------------------------------
-- RPC PARA TODOS
-- ---------------------------------------------------------------------

-- Directorio para la pantalla de login (solo apodo y emoji, sin datos sensibles)
drop function if exists public.directorio();
create or replace function public.directorio()
returns table (usuario text, apodo text, emoji text, foto_url text)
language sql stable security definer set search_path = public as $$
  select usuario, coalesce(apodo, nombre), emoji, foto_url from perfiles order by participa desc, nombre;
$$;

-- Mi wallet
create or replace function public.mi_saldo()
returns table (total int, comprometido int, disponible int)
language sql stable security definer set search_path = public as $$
  select _saldo_total(auth.uid()), _comprometido(auth.uid()),
         _saldo_total(auth.uid()) - _comprometido(auth.uid());
$$;

-- EL RANKING SECRETO: orden de quién tiene más puntos, sin decir cuántos.
-- Solo a ti te da una pista difusa de qué tan cerca estás del de arriba.
create or replace function public.ranking()
returns table (posicion int, perfil_id uuid, nombre text, emoji text, soy_yo boolean, pista text)
language plpgsql stable security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
begin
  if yo is null then raise exception 'Primero entra con tu PIN'; end if;
  return query
  with s as (
    select p.id, coalesce(p.apodo, p.nombre) as n, p.emoji as e, _saldo_total(p.id) as t
    from perfiles p where p.participa
  ), r as (
    select s.*, rank() over (order by s.t desc)::int as pos,
           lag(s.t) over (order by s.t desc) as t_arriba,
           lead(s.t) over (order by s.t desc) as t_abajo
    from s
  )
  select r.pos, r.id, r.n, r.e, (r.id = yo),
    case when r.id <> yo then null
         when r.t_arriba is null and r.t_abajo is null then 'Por ahora estás solo en la mesa'
         when r.t_arriba is null and r.t_abajo = r.t then 'Empate en el primer lugar'
         when r.t_arriba is null and (r.t - r.t_abajo) <= greatest(3, r.t * 0.1) then 'Vas en primero, pero muy de cerca te siguen'
         when r.t_arriba is null then 'Vas en primero, con buena ventaja'
         when r.t_arriba = r.t then 'Vas empatado con alguien'
         when (r.t_arriba - r.t) <= greatest(3, r.t_arriba * 0.1) then 'Estás muy cerca del lugar de arriba'
         when (r.t_arriba - r.t) <= greatest(10, r.t_arriba * 0.3) then 'Un buen juego y alcanzas el lugar de arriba'
         else 'El lugar de arriba está lejos, pero la noche es larga'
    end
  from r order by r.pos, r.n;
end $$;

-- ---------------------------------------------------------------------
-- ÁRBITRO: registrar resultado de SU juego
-- p_posiciones = [uuid 1er lugar, uuid 2do lugar, uuid 3er lugar, ...]
-- ---------------------------------------------------------------------
create or replace function public.registrar_resultado(p_juego_id bigint, p_posiciones uuid[])
returns void
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  j juegos%rowtype;
  i int;
  pts int;
  medallas text[] := array['🥇','🥈','🥉'];
begin
  select * into j from juegos where id = p_juego_id for update;  -- candado: evita doble registro
  if not found then raise exception 'Ese juego no existe'; end if;
  if not (j.arbitro_id = yo or es_admin()) then
    raise exception 'Solo el árbitro de "%" puede registrar quién ganó', j.nombre;
  end if;
  if j.estado = 'terminado' then raise exception '"%" ya quedó registrado y no se puede cambiar', j.nombre; end if;
  if coalesce(array_length(p_posiciones, 1), 0) = 0 then raise exception 'Elige por lo menos el primer lugar'; end if;
  if (select count(distinct x) from unnest(p_posiciones) x) <> array_length(p_posiciones, 1) then
    raise exception 'Nadie puede quedar en dos lugares';
  end if;
  if yo = any(p_posiciones) then
    raise exception 'El árbitro no puede premiarse a sí mismo';
  end if;

  for i in 1 .. array_length(p_posiciones, 1) loop
    if not exists (select 1 from perfiles where id = p_posiciones[i] and participa) then
      raise exception 'En el lugar % hay alguien que no está jugando', i;
    end if;
    pts := coalesce((j.tabla_puntos ->> i::text)::int, 0);
    if pts > 0 then
      insert into movimientos (perfil_id, juego_id, tipo, puntos, nota, creado_por)
      values (p_posiciones[i], j.id, 'premio', pts, i || '° lugar en ' || j.nombre, yo);
    end if;
    if i <= 3 then
      perform _evento('premio', medallas[i], _nombre(p_posiciones[i]) || ' se llevó el ' || i || '° lugar en ' || j.nombre);
    end if;
  end loop;

  update juegos set estado = 'terminado' where id = j.id;
end $$;

-- ---------------------------------------------------------------------
-- SUBASTA
-- ---------------------------------------------------------------------

-- Pujar. A prueba de condiciones de carrera:
--  * FOR UPDATE sobre el regalo → dos pujas al mismo regalo se forman en fila.
--  * FOR UPDATE sobre tu perfil → no puedes gastar el mismo saldo en dos
--    regalos al mismo tiempo desde dos celulares.
create or replace function public.pujar(p_regalo_id bigint, p_monto int)
returns json
language plpgsql security definer set search_path = public as $$
declare
  yo uuid := auth.uid();
  r regalos%rowtype;
  a ajustes%rowtype;
  top_monto int;
  top_perfil uuid;
  minimo int;
  disponible int;
begin
  if not exists (select 1 from perfiles where id = yo and participa and rol <> 'pantalla') then
    raise exception 'Esta cuenta no puede ofertar';
  end if;

  select * into r from regalos where id = p_regalo_id for update;
  if not found then raise exception 'Ese regalo no existe'; end if;
  perform 1 from perfiles where id = yo for update;

  if r.estado <> 'subasta_abierta' then raise exception 'Ese regalo todavía no está en subasta'; end if;
  if r.cierra_en is not null and clock_timestamp() >= r.cierra_en then
    raise exception 'La subasta ya cerró';
  end if;

  select monto, perfil_id into top_monto, top_perfil
  from pujas where regalo_id = r.id order by monto desc, creado_en asc limit 1;

  if top_perfil = yo then raise exception 'Ya vas ganando; no necesitas subirle'; end if;

  minimo := coalesce(top_monto + r.incremento_minimo, r.precio_minimo);
  if p_monto < minimo then raise exception 'La puja mínima ahora es de % puntos', minimo; end if;

  disponible := _saldo_total(yo) - _comprometido(yo);
  if p_monto > disponible then
    raise exception 'No te alcanza: tienes % puntos libres', disponible;
  end if;

  insert into pujas (regalo_id, perfil_id, monto) values (r.id, yo, p_monto);

  -- Anti-francotirador: si faltaban pocos segundos, se extiende el reloj
  select * into a from ajustes where id = 1;
  if r.cierra_en is not null and r.cierra_en - clock_timestamp() < make_interval(secs => a.antifrancotirador) then
    update regalos set cierra_en = clock_timestamp() + make_interval(secs => a.antifrancotirador) where id = r.id;
  end if;

  return json_build_object('ok', true, 'monto', p_monto);
end $$;

-- Admin: abrir subasta (opcionalmente con cuenta regresiva)
create or replace function public.abrir_subasta(p_regalo_id bigint, p_segundos int default null)
returns void
language plpgsql security definer set search_path = public as $$
declare r regalos%rowtype;
begin
  if not es_admin() then raise exception 'Solo el admin abre la subasta'; end if;
  select * into r from regalos where id = p_regalo_id for update;
  if r.estado = 'vendido' then raise exception 'Ese regalo ya tiene dueño'; end if;
  update regalos
     set estado = 'subasta_abierta',
         cierra_en = case when p_segundos is null or p_segundos <= 0 then null
                          else clock_timestamp() + make_interval(secs => p_segundos) end
   where id = r.id;
  perform _evento('subasta', '🔨', 'Comienza la subasta de ' || r.nombre || '!');
end $$;

-- Cerrar subasta. Lo puede hacer el admin en cualquier momento,
-- o cualquiera cuando el reloj ya llegó a cero (auto-cierre desde la app).
create or replace function public.cerrar_subasta(p_regalo_id bigint)
returns json
language plpgsql security definer set search_path = public as $$
declare
  r regalos%rowtype;
  top_monto int;
  top_perfil uuid;
begin
  select * into r from regalos where id = p_regalo_id for update;
  if not found then raise exception 'Ese regalo no existe'; end if;
  if r.estado <> 'subasta_abierta' then return json_build_object('ok', false, 'motivo', 'no_abierta'); end if;
  if not es_admin() and (r.cierra_en is null or clock_timestamp() < r.cierra_en) then
    raise exception 'Solo el admin puede cerrar antes de tiempo';
  end if;

  select monto, perfil_id into top_monto, top_perfil
  from pujas where regalo_id = r.id order by monto desc, creado_en asc limit 1;

  if top_perfil is null then
    update regalos set estado = 'disponible', cierra_en = null where id = r.id;
    perform _evento('subasta', '🦗', r.nombre || ' se quedó sin ofertas; vuelve a la lista');
    return json_build_object('ok', true, 'vendido', false);
  end if;

  insert into movimientos (perfil_id, regalo_id, tipo, puntos, nota, creado_por)
  values (top_perfil, r.id, 'compra', -top_monto, 'Compra en subasta: ' || r.nombre, coalesce(auth.uid(), top_perfil));

  update regalos set estado = 'vendido', ganador_id = top_perfil, precio_final = top_monto, cierra_en = null
   where id = r.id;
  perform _evento('vendido', '🎉', '¡Vendido! ' || r.nombre || ' se lo lleva ' || _nombre(top_perfil) || ' por ' || top_monto || ' puntos');
  return json_build_object('ok', true, 'vendido', true, 'ganador', _nombre(top_perfil), 'monto', top_monto);
end $$;

-- Admin: ocultar / mostrar un regalo
create or replace function public.estado_regalo(p_regalo_id bigint, p_estado text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo admin'; end if;
  if p_estado not in ('oculto','disponible') then raise exception 'Estado no permitido'; end if;
  update regalos set estado = p_estado, cierra_en = null
   where id = p_regalo_id and estado in ('oculto','disponible');
  if not found then raise exception 'No se puede: está en subasta o ya se vendió'; end if;
end $$;

-- ---------------------------------------------------------------------
-- ADMIN: ajustes de puntos y eventos sorpresa
-- ---------------------------------------------------------------------
create or replace function public.ajustar_puntos(p_perfil uuid, p_puntos int, p_tipo text, p_nota text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo admin'; end if;
  if p_tipo not in ('ajuste','bono','impuesto') then raise exception 'Tipo no permitido'; end if;
  insert into movimientos (perfil_id, tipo, puntos, nota, creado_por)
  values (p_perfil, p_tipo, p_puntos, p_nota, auth.uid());
end $$;

-- Lluvia de puntos: bono para todos los que participan
create or replace function public.bono_global(p_puntos int, p_nota text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo admin'; end if;
  if p_puntos <= 0 then raise exception 'El bono debe ser positivo'; end if;
  insert into movimientos (perfil_id, tipo, puntos, nota, creado_por)
  select id, 'bono', p_puntos, p_nota, auth.uid() from perfiles where participa;
  perform _evento('bono', '🌧️', 'Regalo para todos: ' || p_puntos || ' puntos · ' || p_nota);
end $$;

-- "SAT navideño": cobra un % del saldo de cada quien (redondeado hacia abajo)
create or replace function public.cobrar_sat(p_porcentaje int)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo admin'; end if;
  if p_porcentaje not between 1 and 50 then raise exception 'Tiene que ser entre 1 y 50 %%'; end if;
  insert into movimientos (perfil_id, tipo, puntos, nota, creado_por)
  select id, 'impuesto', -(floor((_saldo_total(id) - _comprometido(id)) * p_porcentaje / 100.0))::int,
         'SAT navideño (' || p_porcentaje || '%)', auth.uid()
  from perfiles
  where participa and floor((_saldo_total(id) - _comprometido(id)) * p_porcentaje / 100.0) >= 1;
  perform _evento('impuesto', '🧾', 'El SAT navideño cobró el ' || p_porcentaje || '% a todos');
end $$;

create or replace function public.anular_movimiento(p_id bigint, p_motivo text)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo admin'; end if;
  update movimientos
     set anulado = true, anulado_por = auth.uid(), anulado_en = now(), motivo_anulacion = p_motivo
   where id = p_id and not anulado;
  if not found then raise exception 'No existe o ya estaba anulado'; end if;
end $$;

-- Admin: tabla completa de saldos (solo el admin ve números de todos)
create or replace function public.saldos_admin()
returns table (perfil_id uuid, nombre text, emoji text, total int, comprometido int, disponible int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo admin'; end if;
  return query
  select p.id, coalesce(p.apodo, p.nombre), p.emoji, _saldo_total(p.id), _comprometido(p.id),
         _saldo_total(p.id) - _comprometido(p.id)
  from perfiles p where p.participa order by 4 desc;
end $$;

create or replace function public.revelar(p_valor boolean)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not es_admin() then raise exception 'Solo admin'; end if;
  update ajustes set revelado = p_valor where id = 1;
  if p_valor then perform _evento('wrapped', '🎬', 'El resumen de la noche está listo. Miren la pantalla'); end if;
end $$;

-- ---------------------------------------------------------------------
-- NAVIDAD WRAPPED (solo cuando el admin "revela" la noche)
-- ---------------------------------------------------------------------
create or replace function public.wrapped()
returns json
language plpgsql stable security definer set search_path = public as $$
declare res json;
begin
  if not (es_admin() or (select revelado from ajustes where id = 1)) then
    raise exception 'El resumen todavía es secreto';
  end if;

  with gente as (
    select p.id, coalesce(p.apodo, p.nombre) n, p.emoji e,
      coalesce(sum(m.puntos) filter (where m.tipo in ('premio','bono') and not m.anulado), 0)::int ganado,
      coalesce(-sum(m.puntos) filter (where m.tipo = 'compra' and not m.anulado), 0)::int gastado,
      coalesce(sum(m.puntos) filter (where not m.anulado), 0)::int saldo,
      count(*) filter (where m.tipo = 'premio' and not m.anulado) premios
    from perfiles p left join movimientos m on m.perfil_id = p.id
    where p.participa group by p.id
  ),
  tiempos as (select distinct creado_en t from movimientos where not anulado),
  acum as (
    select t.t, g.id,
      (select coalesce(sum(puntos), 0) from movimientos m
        where m.perfil_id = g.id and not m.anulado and m.creado_en <= t.t) s
    from tiempos t cross join gente g
  ),
  rk as (select t, id, rank() over (partition by t order by s desc) r from acum),
  remontada as (
    select id, max(r) - (array_agg(r order by t desc))[1] subio from rk group by id
  ),
  regalo_top as (
    select r.nombre, r.emoji, count(pj.id) pujas from regalos r join pujas pj on pj.regalo_id = r.id
    group by r.id order by 3 desc limit 1
  ),
  pujador as (
    select perfil_id, count(*) c from pujas group by perfil_id order by 2 desc limit 1
  )
  select json_build_object(
    'mvp',       (select json_build_object('nombre', n, 'emoji', e, 'valor', ganado, 'premios', premios) from gente order by ganado desc limit 1),
    'gastador',  (select json_build_object('nombre', n, 'emoji', e, 'valor', gastado) from gente where gastado > 0 order by gastado desc limit 1),
    'tacano',    (select json_build_object('nombre', n, 'emoji', e, 'valor', saldo) from gente order by saldo desc limit 1),
    'remontada', (select json_build_object('nombre', g.n, 'emoji', g.e, 'valor', rm.subio) from remontada rm join gente g on g.id = rm.id where rm.subio > 0 order by rm.subio desc limit 1),
    'regalo',    (select json_build_object('nombre', nombre, 'emoji', emoji, 'valor', pujas) from regalo_top),
    'pujador',   (select json_build_object('nombre', _nombre(perfil_id), 'emoji', (select emoji from perfiles where id = perfil_id), 'valor', c) from pujador),
    'totales',   (select json_build_object('puntos_repartidos', coalesce(sum(ganado),0), 'puntos_gastados', coalesce(sum(gastado),0),
                         'pujas', (select count(*) from pujas), 'juegos', (select count(*) from juegos where estado = 'terminado')) from gente),
    'tabla',     (select json_agg(json_build_object('nombre', n, 'emoji', e, 'ganado', ganado, 'gastado', gastado, 'saldo', saldo) order by saldo desc) from gente)
  ) into res;
  return res;
end $$;

-- ---------------------------------------------------------------------
-- SEGURIDAD: RLS
-- ---------------------------------------------------------------------
alter table public.perfiles    enable row level security;
alter table public.juegos      enable row level security;
alter table public.movimientos enable row level security;
alter table public.regalos     enable row level security;
alter table public.pujas       enable row level security;
alter table public.eventos     enable row level security;
alter table public.ajustes     enable row level security;

-- Limpia políticas previas para poder re-ejecutar el script
do $$ declare pol record; begin
  for pol in select policyname, tablename from pg_policies where schemaname = 'public'
    and tablename in ('perfiles','juegos','movimientos','regalos','pujas','eventos','ajustes') loop
    execute format('drop policy %I on public.%I', pol.policyname, pol.tablename);
  end loop;
end $$;

-- perfiles: todos ven nombres/emojis; solo admin edita (rol, apodo, emoji…)
create policy perfiles_leer  on public.perfiles for select to authenticated using (true);
create policy perfiles_admin on public.perfiles for update to authenticated using (es_admin()) with check (es_admin());

-- juegos: todos leen; admin administra
create policy juegos_leer  on public.juegos for select to authenticated using (true);
create policy juegos_admin on public.juegos for all    to authenticated using (es_admin()) with check (es_admin());

-- movimientos: cada quien ve SOLO los suyos; admin ve todos; NADIE escribe directo
create policy mov_leer on public.movimientos for select to authenticated
  using (perfil_id = auth.uid() or es_admin());

-- regalos: ocultos solo para admin; admin edita textos (estado solo por funciones)
create policy regalos_leer   on public.regalos for select to authenticated using (estado <> 'oculto' or es_admin());
create policy regalos_crear  on public.regalos for insert to authenticated with check (es_admin() and estado in ('oculto','disponible'));
create policy regalos_editar on public.regalos for update to authenticated using (es_admin()) with check (es_admin());
create policy regalos_borrar on public.regalos for delete to authenticated
  using (es_admin() and estado in ('oculto','disponible') and not exists (select 1 from pujas where regalo_id = regalos.id));

-- pujas y eventos: públicos para quien inició sesión (así funciona una subasta); escritura solo por RPC
create policy pujas_leer   on public.pujas   for select to authenticated using (true);
create policy eventos_leer on public.eventos for select to authenticated using (true);

create policy ajustes_leer  on public.ajustes for select to authenticated using (true);
create policy ajustes_admin on public.ajustes for update to authenticated using (es_admin()) with check (es_admin());

-- Privilegios de columna: el admin no puede "vender" un regalo a mano
revoke update on public.regalos from anon, authenticated;
grant  update (nombre, descripcion, emoji, imagen_url, precio_minimo, incremento_minimo, orden) on public.regalos to authenticated;
revoke update on public.ajustes from anon, authenticated;
grant  update (nombre_evento, segundos_subasta, antifrancotirador) on public.ajustes to authenticated;
revoke update on public.perfiles from anon, authenticated;
grant  update (nombre, apodo, emoji, foto_url, rol, participa) on public.perfiles to authenticated;

-- Nadie (ni anon ni authenticated) puede tocar el libro ni las pujas por fuera
revoke insert, update, delete, truncate on public.movimientos, public.pujas, public.eventos from anon, authenticated;
-- Sin sesión no se lee ninguna tabla (defensa extra además de RLS)
revoke all on all tables in schema public from anon;

-- Funciones: solo usuarios con sesión (directorio también para la pantalla de login)
do $$ declare f record; begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname in (
             'es_admin','_nombre','_saldo_total','_comprometido','_evento','directorio','mi_saldo','ranking',
             'registrar_resultado','pujar','abrir_subasta','cerrar_subasta','estado_regalo','ajustar_puntos',
             'bono_global','cobrar_sat','anular_movimiento','saldos_admin','revelar','wrapped') loop
    execute format('revoke all on function %s from public, anon', f.sig);
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;
-- Las internas no se exponen ni a usuarios con sesión
revoke execute on function public._saldo_total(uuid), public._comprometido(uuid), public._evento(text,text,text), public._nombre(uuid) from authenticated;
grant execute on function public.directorio() to anon;

-- ---------------------------------------------------------------------
-- TIEMPO REAL (Supabase Realtime respeta RLS: cada quien recibe lo que puede leer)
-- ---------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['pujas','regalos','eventos','juegos','movimientos','ajustes'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;
