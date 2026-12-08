-- Pruebas de seguridad. Cada bloque espera un error o un resultado concreto.
\set ON_ERROR_STOP on
\set QUIET on

-- Familia de prueba
insert into auth.users values
 ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),
 ('00000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000004'),
 ('00000000-0000-0000-0000-000000000009');
insert into perfiles (id, usuario, nombre, emoji, rol, participa) values
 ('00000000-0000-0000-0000-000000000001','elliot','Elliot','🦊','admin',true),
 ('00000000-0000-0000-0000-000000000002','lupe','Tía Lupe','🌮','jugador',true),
 ('00000000-0000-0000-0000-000000000003','beto','Tío Beto','🧔','jugador',true),
 ('00000000-0000-0000-0000-000000000004','abue','Abuelita','👵','jugador',true),
 ('00000000-0000-0000-0000-000000000009','tele','Pantalla TV','📺','pantalla',false);
update juegos set arbitro_id = '00000000-0000-0000-0000-000000000003' where nombre = 'Lotería navideña';
update juegos set arbitro_id = '00000000-0000-0000-0000-000000000004' where nombre = 'Caricaturas';

create or replace function pg_temp.como(u text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', u, false); end $$;

create or replace function pg_temp.espera_error(sql text, fragmento text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FALLO: debió rechazarse → %', sql;
exception when others then
  if sqlerrm like 'FALLO:%' then raise; end if;
  if position(lower(fragmento) in lower(sqlerrm)) = 0 then
    raise exception 'FALLO: error inesperado "%" para %', sqlerrm, sql;
  end if;
  raise notice 'OK rechazado: %', sqlerrm;
end $$;

set role authenticated;

-- 1. Jugador no puede escribir en movimientos
select pg_temp.como('00000000-0000-0000-0000-000000000002');
select pg_temp.espera_error($$insert into movimientos (perfil_id,tipo,puntos) values ('00000000-0000-0000-0000-000000000002','bono',999)$$, 'permission denied');
select pg_temp.espera_error($$update movimientos set puntos = 999$$, 'permission denied');

-- 2. Árbitro no puede registrar un juego ajeno (Beto arbitra Lotería, no Caricaturas)
select pg_temp.como('00000000-0000-0000-0000-000000000003');
select pg_temp.espera_error($$select registrar_resultado((select id from juegos where nombre='Caricaturas'), array['00000000-0000-0000-0000-000000000002'::uuid])$$, 'Solo el árbitro');

-- 3. Árbitro no puede premiarse a sí mismo
select pg_temp.espera_error($$select registrar_resultado((select id from juegos where nombre='Lotería navideña'), array['00000000-0000-0000-0000-000000000003'::uuid])$$, 'a sí mismo');

-- 4. Registro válido y doble registro bloqueado
select registrar_resultado((select id from juegos where nombre='Lotería navideña'),
  array['00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000004','00000000-0000-0000-0000-000000000001']::uuid[]);
select pg_temp.espera_error($$select registrar_resultado((select id from juegos where nombre='Lotería navideña'), array['00000000-0000-0000-0000-000000000004'::uuid])$$, 'ya quedó registrado');

-- 5. Cada quien ve solo sus movimientos
select pg_temp.como('00000000-0000-0000-0000-000000000002');
do $$ begin
  if (select count(distinct perfil_id) from movimientos) <> 1 then raise exception 'FALLO: Lupe ve movimientos ajenos'; end if;
  if (select total from mi_saldo()) <> 15 then raise exception 'FALLO: saldo de Lupe debía ser 15'; end if;
  if (select count(*) from saldos) <> 1 then raise exception 'FALLO: la vista saldos filtra datos ajenos'; end if;
  raise notice 'OK: Lupe solo ve lo suyo (saldo 15)';
end $$;

-- 6. El ranking no trae puntos, y la pista solo es para mí
do $$ declare cols text; begin
  select string_agg(column_name::text, ',') into cols from (
    select (json_each(row_to_json(r))).key as column_name from ranking() r limit 1) x;
  if cols ~ 'total|saldo|puntos' then raise exception 'FALLO: ranking expone puntos: %', cols; end if;
  if (select count(*) from ranking() where pista is not null and not soy_yo) > 0 then raise exception 'FALLO: pistas ajenas'; end if;
  if (select posicion from ranking() where soy_yo) <> 1 then raise exception 'FALLO: Lupe debía ir 1°'; end if;
  raise notice 'OK ranking secreto: %', (select string_agg(posicion || '.' || nombre, ' ') from ranking());
end $$;

-- 7. Jugador no puede abrir subastas ni ver regalos ocultos ni vender a mano
select pg_temp.espera_error($$select abrir_subasta(1)$$, 'Solo el admin');
do $$ begin
  if exists (select 1 from regalos where estado = 'oculto') then raise exception 'FALLO: ve regalos ocultos'; end if;
  raise notice 'OK: regalos ocultos invisibles';
end $$;
select pg_temp.como('00000000-0000-0000-0000-000000000001');
select pg_temp.espera_error($$update regalos set estado='vendido', ganador_id='00000000-0000-0000-0000-000000000001' where id=1$$, 'permission denied');

-- 8. Subasta: saldo insuficiente, puja mínima, no pujar sobre uno mismo, apartado de puntos
select abrir_subasta(1);   -- Caja misteriosa (mín 5, +1)
select abrir_subasta(2);   -- Algo para el frío (mín 8, +2)
select pg_temp.como('00000000-0000-0000-0000-000000000002');   -- Lupe: 15 pts
select pg_temp.espera_error($$select pujar(1, 16)$$, 'No te alcanza');
select pg_temp.espera_error($$select pujar(1, 4)$$, 'mínima');
select pujar(1, 10);
select pg_temp.espera_error($$select pujar(1, 11)$$, 'Ya vas ganando');
-- 10 apartados → solo le quedan 5 disponibles para otro regalo
select pg_temp.espera_error($$select pujar(2, 8)$$, 'No te alcanza');
do $$ begin
  if (select disponible from mi_saldo()) <> 5 then raise exception 'FALLO: disponible debía ser 5'; end if;
  raise notice 'OK: puntos apartados por puja ganadora';
end $$;

-- La abuela (8 pts) supera con lo justo y Lupe recupera sus puntos
select pg_temp.como('00000000-0000-0000-0000-000000000004');
select pg_temp.espera_error($$select pujar(1, 10)$$, 'mínima');
select pg_temp.espera_error($$select pujar(1, 11)$$, 'No te alcanza');
select pg_temp.como('00000000-0000-0000-0000-000000000001');   -- Elliot: 4 pts
select pg_temp.espera_error($$select pujar(1, 11)$$, 'No te alcanza');

-- 9. La TV no puede pujar
select pg_temp.como('00000000-0000-0000-0000-000000000009');
select pg_temp.espera_error($$select pujar(1, 11)$$, 'no puede ofertar');

-- 10. Nadie que no sea admin cierra antes de tiempo
select pg_temp.como('00000000-0000-0000-0000-000000000003');
select pg_temp.espera_error($$select cerrar_subasta(1)$$, 'antes de tiempo');

-- 11. Admin cierra: se cobra la compra
select pg_temp.como('00000000-0000-0000-0000-000000000001');
select cerrar_subasta(1);
select pg_temp.como('00000000-0000-0000-0000-000000000002');
do $$ begin
  if (select total from mi_saldo()) <> 5 or (select comprometido from mi_saldo()) <> 0 then
    raise exception 'FALLO: tras la compra Lupe debía tener 5'; end if;
  raise notice 'OK: compra cobrada, saldo 5';
end $$;

-- 12. Wrapped secreto hasta que el admin revele
select pg_temp.espera_error($$select wrapped()$$, 'secreto');
select pg_temp.como('00000000-0000-0000-0000-000000000001');
select revelar(true);
select pg_temp.como('00000000-0000-0000-0000-000000000002');
select wrapped()->'mvp' as mvp, wrapped()->'gastador' as gastador;

-- 13. Anon (sin sesión) no lee nada, salvo el directorio
reset role; set role anon;
select pg_temp.como('');
select pg_temp.espera_error($$select * from movimientos$$, 'permission denied');
select pg_temp.espera_error($$select * from ranking()$$, 'permission denied');
select count(*) as directorio_anon from directorio();

reset role;
\echo '✅ TODAS LAS PRUEBAS PASARON'
