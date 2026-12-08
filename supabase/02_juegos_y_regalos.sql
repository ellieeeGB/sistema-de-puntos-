-- =====================================================================
--  Juegos y regalos de ejemplo. Edítalos a tu gusto (o créalos desde
--  el Panel admin de la app). Ejecuta DESPUÉS de crear a la familia
--  con `node scripts/crear-familia.mjs` si quieres asignar árbitros aquí.
-- =====================================================================

insert into public.juegos (nombre, descripcion, emoji, tabla_puntos, orden) values
  ('Lotería navideña', 'La clásica, con cartas de temporada', '🃏', '{"1":15,"2":8,"3":4}', 1),
  ('Caricaturas',      'Adivina la película navideña dibujada', '🎨', '{"1":10,"2":6,"3":3}', 2),
  ('Maratón de villancicos', 'Completa la letra antes que nadie', '🎶', '{"1":10,"2":6,"3":3}', 3),
  ('Torre de vasos',   'Un minuto para apilar 10 vasos', '🥤', '{"1":12,"2":7,"3":3}', 4),
  ('Trivia familiar',  '¿Quién conoce mejor a la familia?', '🧠', '{"1":20,"2":10,"3":5}', 5)
on conflict do nothing;

insert into public.regalos (nombre, descripcion, emoji, precio_minimo, incremento_minimo, estado, orden) values
  ('Caja misteriosa chica',  'Cabe en una mano y huele rico',             '📦', 5,  1, 'disponible', 1),
  ('Algo para el frío',      'Te va a abrazar todo enero',                '🧣', 8,  2, 'disponible', 2),
  ('El sobre dorado',        'Nadie sabe qué hay adentro. Nadie.',        '✉️', 10, 2, 'disponible', 3),
  ('Kit de antojos',         'Dulce, salado y algo picosito',             '🍫', 6,  1, 'disponible', 4),
  ('La joya de la noche',    'El regalo que todos van a querer',          '💎', 15, 3, 'oculto',     5)
on conflict do nothing;
