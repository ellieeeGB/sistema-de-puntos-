// MODO DEMO: mismo contrato que api-supabase.js, pero todo vive en el
// navegador (localStorage) con las MISMAS reglas que la base de datos.
// Sirve para enseñar la app antes de configurar Supabase. Hay "bots"
// familiares que pujan solos para que la subasta se sienta viva.

const KEY = 'banco-demo-v1';
const KEY_SESION = 'banco-demo-sesion';
const canal = 'BroadcastChannel' in window ? new BroadcastChannel('banco-demo') : null;
const oyentes = new Set();
const ahora = () => new Date().toISOString();

function semilla() {
  const p = (id, usuario, nombre, emoji, rol = 'jugador', participa = true) => ({ id, usuario, nombre, apodo: null, emoji, rol, participa, registrado: usuario !== 'mama' });
  const s = {
    seq: 100,
    perfiles: [
      p('u1', 'elliot', 'Elliot', '🦊', 'admin'), p('u2', 'lupe', 'Tía Lupe', '🌮'), p('u3', 'beto', 'Tío Beto', '🧔'),
      p('u4', 'abue', 'Abuelita', '👵'), p('u5', 'sofi', 'Prima Sofi', '🦄'), p('u6', 'dany', 'Primo Dany', '🎮'),
      p('u7', 'mama', 'Mamá', '💐'), p('u8', 'papa', 'Papá', '🍖'), p('u9', 'tele', 'Pantalla TV', '📺', 'pantalla', false),
    ],
    juegos: [
      { id: 1, nombre: 'Lotería navideña', descripcion: 'La clásica, con cartas de temporada', emoji: '🃏', arbitro_id: 'u3', estado: 'terminado', tabla_puntos: { 1: 15, 2: 8, 3: 4 }, orden: 1 },
      { id: 2, nombre: 'Caricaturas', descripcion: 'Adivina la película dibujada', emoji: '🎨', arbitro_id: 'u7', estado: 'terminado', tabla_puntos: { 1: 10, 2: 6, 3: 3 }, orden: 2 },
      { id: 3, nombre: 'Maratón de villancicos', descripcion: 'Completa la letra antes que nadie', emoji: '🎶', arbitro_id: 'u1', estado: 'pendiente', tabla_puntos: { 1: 10, 2: 6, 3: 3 }, orden: 3 },
      { id: 4, nombre: 'Torre de vasos', descripcion: 'Un minuto para apilar 10 vasos', emoji: '🥤', arbitro_id: 'u4', estado: 'pendiente', tabla_puntos: { 1: 12, 2: 7, 3: 3 }, orden: 4 },
      { id: 5, nombre: 'Trivia familiar', descripcion: '¿Quién conoce mejor a la familia?', emoji: '🧠', arbitro_id: 'u1', estado: 'pendiente', tabla_puntos: { 1: 20, 2: 10, 3: 5 }, orden: 5 },
    ],
    regalos: [
      { id: 1, nombre: 'Caja misteriosa chica', descripcion: 'Cabe en una mano y huele rico', emoji: '📦', precio_minimo: 5, incremento_minimo: 1, estado: 'disponible', orden: 1 },
      { id: 2, nombre: 'Algo para el frío', descripcion: 'Te va a abrazar todo enero', emoji: '🧣', precio_minimo: 8, incremento_minimo: 2, estado: 'disponible', orden: 2 },
      { id: 3, nombre: 'El sobre dorado', descripcion: 'Nadie sabe qué hay adentro. Nadie.', emoji: '✉️', precio_minimo: 10, incremento_minimo: 2, estado: 'disponible', orden: 3 },
      { id: 4, nombre: 'Kit de antojos', descripcion: 'Dulce, salado y algo picosito', emoji: '🍫', precio_minimo: 6, incremento_minimo: 1, estado: 'disponible', orden: 4 },
      { id: 5, nombre: 'La joya de la noche', descripcion: 'El regalo que todos van a querer', emoji: '💎', precio_minimo: 15, incremento_minimo: 3, estado: 'oculto', orden: 5 },
    ],
    movimientos: [], pujas: [], eventos: [],
    ajustes: { nombre_evento: 'Nochebuena 2026 (demo)', segundos_subasta: 45, antifrancotirador: 10, revelado: false },
  };
  // Dos juegos ya jugados para que el ranking tenga vida
  const t0 = Date.now() - 3600e3;
  const premio = (pid, jid, pts, lugar, min) => s.movimientos.push({
    id: ++s.seq, perfil_id: pid, juego_id: jid, regalo_id: null, tipo: 'premio', puntos: pts,
    nota: `${lugar}° lugar en ${s.juegos[jid - 1].nombre}`, creado_por: 'u3', creado_en: new Date(t0 + min * 60e3).toISOString(), anulado: false,
  });
  premio('u2', 1, 15, 1, 0); premio('u1', 1, 8, 2, 0); premio('u6', 1, 4, 3, 0);
  premio('u5', 2, 10, 1, 20); premio('u8', 2, 6, 2, 20); premio('u1', 2, 3, 3, 20);
  s.movimientos.push({ id: ++s.seq, perfil_id: 'u4', tipo: 'bono', puntos: 12, nota: 'Por hacer el ponche', creado_en: new Date(t0 + 30 * 60e3).toISOString(), anulado: false });
  s.movimientos.push({ id: ++s.seq, perfil_id: 'u7', tipo: 'bono', puntos: 7, nota: 'Por traer la piñata', creado_en: new Date(t0 + 31 * 60e3).toISOString(), anulado: false });
  s.movimientos.push({ id: ++s.seq, perfil_id: 'u3', tipo: 'bono', puntos: 5, nota: 'Por traer el hielo', creado_en: new Date(t0 + 32 * 60e3).toISOString(), anulado: false });
  s.eventos.push({ id: ++s.seq, tipo: 'premio', emoji: '🥇', mensaje: 'Prima Sofi se llevó el 1° lugar en Caricaturas', creado_en: new Date(t0 + 20 * 60e3).toISOString() });
  s.eventos.push({ id: ++s.seq, tipo: 'premio', emoji: '🥇', mensaje: 'Tía Lupe se llevó el 1° lugar en Lotería navideña', creado_en: new Date(t0).toISOString() });
  return s;
}

let S = cargar();
function cargar() { try { return JSON.parse(localStorage.getItem(KEY)) || semilla(); } catch { return semilla(); } }
function guardar(tabla) {
  localStorage.setItem(KEY, JSON.stringify(S));
  canal?.postMessage(tabla);
  oyentes.forEach((cb) => cb(tabla));
}
canal && (canal.onmessage = (e) => { S = cargar(); oyentes.forEach((cb) => cb(e.data)); });

const yoId = () => localStorage.getItem(KEY_SESION);
const yo = () => S.perfiles.find((p) => p.id === yoId());
const nombre = (id) => { const p = S.perfiles.find((x) => x.id === id); return p ? p.apodo || p.nombre : '¿?'; };
const esAdmin = () => yo()?.rol === 'admin';
const falla = (m) => { throw new Error(m); };
const total = (id) => S.movimientos.filter((m) => m.perfil_id === id && !m.anulado).reduce((a, m) => a + m.puntos, 0);
const topDe = (rid) => S.pujas.filter((p) => p.regalo_id === rid).sort((a, b) => b.monto - a.monto || a.creado_en.localeCompare(b.creado_en))[0];
const comprometido = (id) => S.regalos.filter((r) => r.estado === 'subasta_abierta')
  .reduce((a, r) => { const t = topDe(r.id); return a + (t?.perfil_id === id ? t.monto : 0); }, 0);
const evento = (tipo, emoji, mensaje) => S.eventos.push({ id: ++S.seq, tipo, emoji, mensaje, creado_en: ahora() });
const mov = (o) => S.movimientos.push({ id: ++S.seq, juego_id: null, regalo_id: null, creado_por: yoId(), creado_en: ahora(), anulado: false, ...o });
const soloAdmin = () => esAdmin() || falla('Solo admin');
const clon = (x) => JSON.parse(JSON.stringify(x));

function pista(r, i, lista) {
  const arriba = lista[i - 1]?.t, abajo = lista[i + 1]?.t;
  if (arriba == null && abajo == null) return 'Por ahora estás solo en la mesa';
  if (arriba == null && abajo === r.t) return 'Empate en el primer lugar';
  if (arriba == null && r.t - abajo <= Math.max(3, r.t * 0.1)) return 'Vas en primero, pero muy de cerca te siguen';
  if (arriba == null) return 'Vas en primero, con buena ventaja';
  if (arriba === r.t) return 'Vas empatado con alguien';
  if (arriba - r.t <= Math.max(3, arriba * 0.1)) return 'Estás muy cerca del lugar de arriba';
  if (arriba - r.t <= Math.max(10, arriba * 0.3)) return 'Un buen juego y alcanzas el lugar de arriba';
  return 'El lugar de arriba está lejos, pero la noche es larga';
}

function pujarComo(pid, rid, monto) {
  const p = S.perfiles.find((x) => x.id === pid);
  if (!p?.participa || p.rol === 'pantalla') falla('Esta cuenta no puede ofertar');
  const r = S.regalos.find((x) => x.id === rid) || falla('Ese regalo no existe');
  if (r.estado !== 'subasta_abierta') falla('Ese regalo todavía no está en subasta');
  if (r.cierra_en && Date.now() >= Date.parse(r.cierra_en)) falla('La subasta ya cerró');
  const t = topDe(rid);
  if (t?.perfil_id === pid) falla('Ya vas ganando; no necesitas subirle');
  const minimo = t ? t.monto + r.incremento_minimo : r.precio_minimo;
  if (monto < minimo) falla(`La puja mínima ahora es de ${minimo} puntos`);
  const disp = total(pid) - comprometido(pid);
  if (monto > disp) falla(`No te alcanza: tienes ${disp} puntos libres`);
  S.pujas.push({ id: ++S.seq, regalo_id: rid, perfil_id: pid, monto, creado_en: ahora() });
  const af = S.ajustes.antifrancotirador * 1000;
  if (r.cierra_en && Date.parse(r.cierra_en) - Date.now() < af) r.cierra_en = new Date(Date.now() + af).toISOString();
  guardar('pujas');
}

// Bots: familiares de mentira que pujan solos durante la demo
setInterval(() => {
  const abiertos = S.regalos.filter((r) => r.estado === 'subasta_abierta');
  for (const r of abiertos) {
    if (r.cierra_en && Date.now() >= Date.parse(r.cierra_en)) continue;
    if (Math.random() > 0.3) continue;
    const t = topDe(r.id);
    const min = t ? t.monto + r.incremento_minimo : r.precio_minimo;
    const candidatos = S.perfiles.filter((p) => p.participa && p.id !== yoId() && p.id !== t?.perfil_id
      && total(p.id) - comprometido(p.id) >= min && Math.random() < 0.6);
    const bot = candidatos[Math.floor(Math.random() * candidatos.length)];
    if (bot) { try { pujarComo(bot.id, r.id, min + (Math.random() < 0.3 ? r.incremento_minimo : 0)); } catch { /* no le alcanzó */ } }
  }
}, 2500);

export const api = {
  modo: 'demo',
  async directorio() { return S.perfiles.map((p) => ({ usuario: p.usuario, apodo: p.apodo || p.nombre, emoji: p.emoji, foto_url: p.foto_url || null, registrado: p.registrado !== false })); },
  async registrar(pin, emoji) {
    if (!/^\d{4}$/.test(pin)) falla('El PIN es de 4 números');
    const p = yo() || falla('Primero entra con tu invitación');
    p.emoji = emoji; p.registrado = true; guardar('perfiles'); return clon(p);
  },
  async invitaciones() { soloAdmin(); return S.perfiles.filter((p) => p.registrado === false).map((p) => ({ perfil_id: p.id, codigo: 'demo42' })); },
  async login(usuario) {
    const p = S.perfiles.find((x) => x.usuario === usuario) || falla('No conozco a ese usuario');
    localStorage.setItem(KEY_SESION, p.id);
    return clon(p);
  },
  async logout() { localStorage.removeItem(KEY_SESION); },
  async sesion() { return yo() ? clon(yo()) : null; },
  async miSaldo() { const t = total(yoId()), c = comprometido(yoId()); return { total: t, comprometido: c, disponible: t - c }; },
  async ranking() {
    const lista = S.perfiles.filter((p) => p.participa).map((p) => ({ id: p.id, n: p.apodo || p.nombre, e: p.emoji, t: total(p.id) }))
      .sort((a, b) => b.t - a.t || a.n.localeCompare(b.n));
    return lista.map((r, i) => ({
      posicion: lista.findIndex((x) => x.t === r.t) + 1, perfil_id: r.id, nombre: r.n, emoji: r.e,
      soy_yo: r.id === yoId(), pista: r.id === yoId() ? pista(r, i, lista) : null,
    }));
  },
  async misMovimientos() {
    return S.movimientos.filter((m) => m.perfil_id === yoId()).map((m) => ({ ...m, juegos: S.juegos.find((j) => j.id === m.juego_id) || null }))
      .sort((a, b) => b.creado_en.localeCompare(a.creado_en));
  },
  async perfiles() { return clon(S.perfiles); },
  async juegos() { return clon(S.juegos).sort((a, b) => a.orden - b.orden); },
  async regalos() { return clon(S.regalos.filter((r) => r.estado !== 'oculto' || esAdmin())).sort((a, b) => a.orden - b.orden); },
  async pujas(rid) { return clon(S.pujas.filter((p) => !rid || p.regalo_id === rid)).sort((a, b) => b.monto - a.monto); },
  async eventos(n = 20) { return clon(S.eventos).sort((a, b) => b.creado_en.localeCompare(a.creado_en)).slice(0, n); },
  async ajustes() { return clon(S.ajustes); },

  async registrarResultado(jid, ids) {
    const j = S.juegos.find((x) => x.id === jid) || falla('Ese juego no existe');
    if (!(j.arbitro_id === yoId() || esAdmin())) falla(`Solo el árbitro de "${j.nombre}" puede registrar quién ganó`);
    if (j.estado === 'terminado') falla(`"${j.nombre}" ya quedó registrado y no se puede cambiar`);
    if (!ids.length) falla('Elige por lo menos el primer lugar');
    if (new Set(ids).size !== ids.length) falla('Nadie puede quedar en dos lugares');
    if (ids.includes(yoId())) falla('El árbitro no puede premiarse a sí mismo');
    ids.forEach((pid, i) => {
      const pts = Number(j.tabla_puntos[i + 1] || 0);
      if (pts > 0) mov({ perfil_id: pid, juego_id: j.id, tipo: 'premio', puntos: pts, nota: `${i + 1}° lugar en ${j.nombre}` });
      if (i < 3) evento('premio', ['🥇', '🥈', '🥉'][i], `${nombre(pid)} se llevó el ${i + 1}° lugar en ${j.nombre}`);
    });
    j.estado = 'terminado';
    guardar('movimientos');
  },
  async pujar(rid, monto) { pujarComo(yoId(), rid, monto); return { ok: true, monto }; },
  async cerrarSubasta(rid) {
    const r = S.regalos.find((x) => x.id === rid);
    if (r.estado !== 'subasta_abierta') return { ok: false };
    if (!esAdmin() && (!r.cierra_en || Date.now() < Date.parse(r.cierra_en))) falla('Solo el admin puede cerrar antes de tiempo');
    const t = topDe(rid);
    r.cierra_en = null;
    if (!t) { r.estado = 'disponible'; evento('subasta', '🦗', `${r.nombre} se quedó sin ofertas; vuelve a la lista`); guardar('regalos'); return { ok: true, vendido: false }; }
    mov({ perfil_id: t.perfil_id, regalo_id: rid, tipo: 'compra', puntos: -t.monto, nota: `Compra en subasta: ${r.nombre}` });
    Object.assign(r, { estado: 'vendido', ganador_id: t.perfil_id, precio_final: t.monto });
    evento('vendido', '🎉', `¡Vendido! ${r.nombre} se lo lleva ${nombre(t.perfil_id)} por ${t.monto} puntos`);
    guardar('regalos');
    return { ok: true, vendido: true, ganador: nombre(t.perfil_id), monto: t.monto };
  },

  async abrirSubasta(rid, seg) {
    soloAdmin();
    const r = S.regalos.find((x) => x.id === rid);
    if (r.estado === 'vendido') falla('Ese regalo ya tiene dueño');
    r.estado = 'subasta_abierta';
    r.cierra_en = seg > 0 ? new Date(Date.now() + seg * 1000).toISOString() : null;
    evento('subasta', '🔨', `Comienza la subasta de ${r.nombre}!`);
    guardar('regalos');
  },
  async estadoRegalo(rid, e) {
    soloAdmin();
    const r = S.regalos.find((x) => x.id === rid);
    if (!['oculto', 'disponible'].includes(r.estado)) falla('No se puede: está en subasta o ya se vendió');
    r.estado = e; guardar('regalos');
  },
  async crearRegalo(o) { soloAdmin(); S.regalos.push({ id: ++S.seq, estado: 'oculto', orden: S.regalos.length + 1, ...o }); guardar('regalos'); },
  async borrarRegalo(id) { soloAdmin(); S.regalos = S.regalos.filter((r) => r.id !== id || S.pujas.some((p) => p.regalo_id === id)); guardar('regalos'); },
  async crearJuego(o) { soloAdmin(); S.juegos.push({ id: ++S.seq, estado: 'pendiente', orden: S.juegos.length + 1, ...o }); guardar('juegos'); },
  async actualizarJuego(id, c) { soloAdmin(); Object.assign(S.juegos.find((j) => j.id === id), c); guardar('juegos'); },
  async borrarJuego(id) { soloAdmin(); S.juegos = S.juegos.filter((j) => j.id !== id); guardar('juegos'); },
  async ajustarPuntos(pid, puntos, tipo, nota) { soloAdmin(); mov({ perfil_id: pid, tipo, puntos, nota }); guardar('movimientos'); },
  async bonoGlobal(puntos, nota) {
    soloAdmin();
    S.perfiles.filter((p) => p.participa).forEach((p) => mov({ perfil_id: p.id, tipo: 'bono', puntos, nota }));
    evento('bono', '🌧️', `Regalo para todos: ${puntos} puntos · ${nota}`);
    guardar('movimientos');
  },
  async cobrarSat(pct) {
    soloAdmin();
    S.perfiles.filter((p) => p.participa).forEach((p) => {
      const c = Math.floor((total(p.id) - comprometido(p.id)) * pct / 100);
      if (c >= 1) mov({ perfil_id: p.id, tipo: 'impuesto', puntos: -c, nota: `SAT navideño (${pct}%)` });
    });
    evento('impuesto', '🧾', `El SAT navideño cobró el ${pct}% a todos`);
    guardar('movimientos');
  },
  async anularMovimiento(id, motivo) {
    soloAdmin();
    const m = S.movimientos.find((x) => x.id === id && !x.anulado) || falla('No existe o ya estaba anulado');
    Object.assign(m, { anulado: true, anulado_por: yoId(), anulado_en: ahora(), motivo_anulacion: motivo });
    guardar('movimientos');
  },
  async todosMovimientos() {
    soloAdmin();
    return S.movimientos.map((m) => ({ ...m, perfiles: S.perfiles.find((p) => p.id === m.perfil_id) }))
      .sort((a, b) => b.creado_en.localeCompare(a.creado_en));
  },
  async saldosAdmin() {
    soloAdmin();
    return S.perfiles.filter((p) => p.participa).map((p) => ({
      perfil_id: p.id, nombre: p.apodo || p.nombre, emoji: p.emoji, total: total(p.id),
      comprometido: comprometido(p.id), disponible: total(p.id) - comprometido(p.id),
    })).sort((a, b) => b.total - a.total);
  },
  async revelar(v) { soloAdmin(); S.ajustes.revelado = v; if (v) evento('wrapped', '🎬', 'El resumen de la noche está listo. Miren la pantalla'); guardar('ajustes'); },
  async wrapped() {
    if (!(esAdmin() || S.ajustes.revelado)) falla('El resumen todavía es secreto');
    const vivos = S.movimientos.filter((m) => !m.anulado);
    const gente = S.perfiles.filter((p) => p.participa).map((p) => {
      const mios = vivos.filter((m) => m.perfil_id === p.id);
      return {
        id: p.id, nombre: p.apodo || p.nombre, emoji: p.emoji,
        ganado: mios.filter((m) => ['premio', 'bono'].includes(m.tipo)).reduce((a, m) => a + m.puntos, 0),
        gastado: -mios.filter((m) => m.tipo === 'compra').reduce((a, m) => a + m.puntos, 0),
        saldo: mios.reduce((a, m) => a + m.puntos, 0),
        premios: mios.filter((m) => m.tipo === 'premio').length,
      };
    });
    const top = (arr, k) => [...arr].sort((a, b) => b[k] - a[k])[0];
    const pick = (g, k) => g && { nombre: g.nombre, emoji: g.emoji, valor: g[k], premios: g.premios };
    // Remontada: peor lugar que tuvo en la noche vs lugar final
    const tiempos = [...new Set(vivos.map((m) => m.creado_en))].sort();
    const peor = {}, final = {};
    tiempos.forEach((t) => {
      const s = gente.map((g) => ({ id: g.id, s: vivos.filter((m) => m.perfil_id === g.id && m.creado_en <= t).reduce((a, m) => a + m.puntos, 0) }));
      s.forEach((x) => { const r = 1 + s.filter((y) => y.s > x.s).length; peor[x.id] = Math.max(peor[x.id] || 0, r); final[x.id] = r; });
    });
    gente.forEach((g) => { g.subio = (peor[g.id] || 0) - (final[g.id] || 0); });
    const porRegalo = S.regalos.map((r) => ({ nombre: r.nombre, emoji: r.emoji, valor: S.pujas.filter((p) => p.regalo_id === r.id).length }));
    const porPujador = gente.map((g) => ({ nombre: g.nombre, emoji: g.emoji, valor: S.pujas.filter((p) => p.perfil_id === g.id).length }));
    const rem = top(gente.filter((g) => g.subio > 0), 'subio');
    const rg = top(porRegalo.filter((r) => r.valor > 0), 'valor');
    const pj = top(porPujador.filter((r) => r.valor > 0), 'valor');
    return {
      mvp: pick(top(gente, 'ganado'), 'ganado'),
      gastador: pick(top(gente.filter((g) => g.gastado > 0), 'gastado'), 'gastado'),
      tacano: pick(top(gente, 'saldo'), 'saldo'),
      remontada: rem && { nombre: rem.nombre, emoji: rem.emoji, valor: rem.subio },
      regalo: rg || null, pujador: pj || null,
      totales: {
        puntos_repartidos: gente.reduce((a, g) => a + g.ganado, 0), puntos_gastados: gente.reduce((a, g) => a + g.gastado, 0),
        pujas: S.pujas.length, juegos: S.juegos.filter((j) => j.estado === 'terminado').length,
      },
      tabla: [...gente].sort((a, b) => b.saldo - a.saldo).map(({ nombre, emoji, ganado, gastado, saldo }) => ({ nombre, emoji, ganado, gastado, saldo })),
    };
  },
  suscribir(cb) { oyentes.add(cb); return () => oyentes.delete(cb); },
  // En la demo la foto se guarda en tu navegador (ya viene achicada)
  async subirFoto(perfilId, blob) {
    soloAdmin();
    const url = await new Promise((ok) => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
    S.perfiles.find((p) => p.id === perfilId).foto_url = url; guardar('perfiles'); return url;
  },
  async quitarFoto(perfilId) { soloAdmin(); S.perfiles.find((p) => p.id === perfilId).foto_url = null; guardar('perfiles'); },
  reiniciarDemo() { S = semilla(); guardar('todo'); },
};
