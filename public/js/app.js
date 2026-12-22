// =====================================================================
//  Banco del Bolo · app principal (vanilla JS, sin build)
//  Rutas con hash:  #/  #/ranking  #/subasta  #/regalo/ID  #/arbitro[/ID]
//                   #/recibo  #/wrapped  #/tv  #/admin[/tab]  #/mas
// =====================================================================
import { confeti, sonido, vibrar, contar, inclinar, flip } from './fx.js';
import { icono, retrato, recordarFotos, romano, ordinal, monito, esMonito, emojiDe, tieneFoto } from './ui.js';

const C = (window.CONFIG ||= {});
const params = new URLSearchParams(location.search);
const usarDemo = !C.SUPABASE_URL || params.has('demo');
if (!usarDemo) await cargarScript('vendor/supabase.js');
const { api } = await import(usarDemo ? './api-demo.js' : './api-supabase.js');

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const n = (x) => Number(x).toLocaleString('es-MX');
const hace = (iso) => {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 60) return 'ahorita';
  if (s < 3600) return `hace ${Math.floor(s / 60)} min`;
  return new Date(iso).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
};
const nombreDe = (p) => p ? (p.apodo || p.nombre) : 'nadie';
const BASE = location.origin + location.pathname;
const SUF = usarDemo ? '?demo' : '';

let yo = null;
let vista = { refrescar: null, limpiar: null };
let ultimoTotal = null;
const liderando = new Map();

function cargarScript(src) {
  return new Promise((ok, mal) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = mal; document.head.appendChild(s); });
}
function hashCode(s) { let x = 0; for (const c of String(s)) x = (x * 31 + c.charCodeAt(0)) | 0; return Math.abs(x); }

// ---------------------------------------------------------------- piezas comunes
function toast(msg, tipo = 'info') {
  const t = document.createElement('div');
  t.className = `toast ${tipo}`;
  t.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
  t.textContent = msg;
  $('#toasts').appendChild(t);
  setTimeout(() => t.classList.add('fuera'), 3200);
  setTimeout(() => t.remove(), 3700);
}
function confirmar(html, si = 'Sí', no = 'Cancelar') {
  return new Promise((ok) => {
    const m = document.createElement('div');
    m.className = 'modal';
    m.innerHTML = `<div class="modal-caja" role="dialog" aria-modal="true">${html}<div class="fila fin"><button class="btn sec" data-r="0">${no}</button><button class="btn" data-r="1">${si}</button></div></div>`;
    m.addEventListener('click', (e) => { const r = e.target.closest('[data-r]')?.dataset.r; if (r != null || e.target === m) { m.remove(); ok(r === '1'); } });
    document.body.appendChild(m);
    m.querySelector('[data-r="1"]').focus();
  });
}
async function intenta(fn, exito) {
  try { const r = await fn(); if (exito) toast(exito, 'ok'); return r ?? true; }
  catch (e) { toast(e.message, 'error'); vibrar([40, 40, 40]); return null; }
}
const encabezado = (titulo, sub = '', derecha = '') => `
  <header class="top"><div><h1>${titulo}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${derecha}</header>`;
const nav = (activo) => yo?.rol === 'pantalla' ? '' : `
  <nav class="tabbar" aria-label="Secciones">
    ${[['', 'cartera', 'Cartera'], ['ranking', 'podio', 'La mesa'], ['subasta', 'martillo', 'Subasta'], ['mas', 'mas', 'Más']]
      .map(([r, i, t]) => `<a href="#/${r}" class="${activo === r ? 'on' : ''}" ${activo === r ? 'aria-current="page"' : ''}>${icono(i)}<span>${t}</span></a>`).join('')}
  </nav>`;

// Esfera del árbol con la foto de alguien (o sus iniciales)
const esfera = (p, clase = '') => `<span class="esfera ${clase}"><i class="esf-cap" aria-hidden="true"></i>${retrato(p)}</span>`;
// Si la persona tiene monito, sale el monito bailando; si no, su esfera colgada de un hilo.
const figura = (p, clase = '') => monito(p, clase) || `<i class="hilo" aria-hidden="true"></i>${esfera(p, clase)}`;
// El emoji de cada quien junto a su nombre (si su círculo ya muestra foto o monito)
const insignia = (p) => (tieneFoto(p) && emojiDe(p) ? ` <span class="insignia" aria-hidden="true">${h(emojiDe(p))}</span>` : '');
const logo = (clase = '') => `<div class="logo ${clase}"><span>Banco del</span><strong>Bolo</strong></div>`;

// Prepara la imagen antes de subirla.
// - Si el borde es de un solo color (un monito sobre fondo rojo, blanco, etc.), quita ese fondo,
//   deja solo la figura más grande, la recorta y la guarda como PNG transparente: es un "monito".
// - Si no, es una foto normal: cuadrado centrado de 480 px en JPG (~40 KB).
async function achicarFoto(archivo) {
  const img = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const esc = Math.min(1, 720 / Math.max(img.width, img.height));
  const w = Math.round(img.width * esc), hh = Math.round(img.height * esc);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = hh;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.drawImage(img, 0, 0, w, hh);
  const datos = cx.getImageData(0, 0, w, hh), px = datos.data;

  // Color promedio del borde y qué tan parejo es
  const borde = [];
  for (let x = 0; x < w; x++) borde.push(x, (hh - 1) * w + x);
  for (let y = 1; y < hh - 1; y++) borde.push(y * w, y * w + w - 1);
  const prom = [0, 0, 0];
  borde.forEach((i) => { prom[0] += px[i * 4]; prom[1] += px[i * 4 + 1]; prom[2] += px[i * 4 + 2]; });
  prom.forEach((v, k) => (prom[k] = v / borde.length));
  const dist = (i) => Math.hypot(px[i * 4] - prom[0], px[i * 4 + 1] - prom[1], px[i * 4 + 2] - prom[2]);
  const parejo = borde.filter((i) => dist(i) < 70).length / borde.length;

  if (parejo < 0.7) {   // foto normal
    const m = Math.min(img.width, img.height), lado = 480;
    const c2 = document.createElement('canvas'); c2.width = c2.height = lado;
    c2.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, lado, lado);
    return new Promise((ok, mal) => c2.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/jpeg', 0.85));
  }

  // 1) Inunda el fondo desde el borde (no cruza el contorno blanco del monito)
  const fondo = new Uint8Array(w * hh), pila = [];
  borde.forEach((i) => { if (dist(i) < 90) { fondo[i] = 1; pila.push(i); } });
  while (pila.length) {
    const i = pila.pop(), x = i % w;
    for (const j of [i - w, i + w, x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) {
      if (j >= 0 && j < w * hh && !fondo[j] && dist(j) < 90) { fondo[j] = 1; pila.push(j); }
    }
  }
  // 2) Se queda solo con la figura más grande (quita botones o basura en las esquinas)
  const grupo = new Int32Array(w * hh); let mejor = 0, mejorTam = 0, n = 0;
  for (let i = 0; i < w * hh; i++) {
    if (fondo[i] || grupo[i]) continue;
    n++; let tam = 0; grupo[i] = n; pila.push(i);
    while (pila.length) {
      const k = pila.pop(), x = k % w; tam++;
      for (const j of [k - w, k + w, x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1]) {
        if (j >= 0 && j < w * hh && !fondo[j] && !grupo[j]) { grupo[j] = n; pila.push(j); }
      }
    }
    if (tam > mejorTam) { mejorTam = tam; mejor = n; }
  }
  let x0 = w, y0 = hh, x1 = 0, y1 = 0;
  for (let i = 0; i < w * hh; i++) {
    if (grupo[i] !== mejor) { px[i * 4 + 3] = 0; continue; }
    const x = i % w, y = (i / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  cx.putImageData(datos, 0, 0);
  const sal = document.createElement('canvas'); sal.width = x1 - x0 + 1; sal.height = y1 - y0 + 1;
  sal.getContext('2d').drawImage(cv, x0, y0, sal.width, sal.height, 0, 0, sal.width, sal.height);
  return new Promise((ok, mal) => sal.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/png'));
}

// ---------------------------------------------------------------- router
const rutas = {
  '': vInicio, registro: vRegistro, ranking: vRanking, subasta: vSubasta, regalo: vSubasta, arbitro: vArbitro,
  recibo: vRecibo, wrapped: vWrapped, tv: vTV, admin: vAdmin, mas: vMas, login: vLogin,
};
async function router() {
  vista.limpiar?.();
  vista = { refrescar: null, limpiar: null };
  const [ruta, arg] = location.hash.replace(/^#\/?/, '').split('/');
  if (!yo) return vLogin();
  if (yo.registrado === false && yo.rol !== 'pantalla' && ruta !== 'registro') return (location.hash = '#/registro');
  if (yo.rol === 'pantalla' && ruta !== 'tv' && ruta !== 'wrapped') return (location.hash = '#/tv');
  document.body.dataset.ruta = ruta || 'inicio';
  try { await (rutas[ruta] || vInicio)(arg); }
  catch (e) { app.innerHTML = `<div class="vacio">Algo salió mal: ${h(e.message)}<br><a href="#/">Volver a mi cartera</a></div>`; }
  window.scrollTo?.(0, 0);
}

// Tiempo real
let pendiente = new Set(), reloj;
function alCambiar(tabla) {
  pendiente.add(tabla);
  clearTimeout(reloj);
  reloj = setTimeout(async () => {
    const tablas = pendiente; pendiente = new Set();
    if (!yo) return;
    if (yo.rol !== 'pantalla') await vigilarMiDinero(tablas).catch(() => {});
    vista.refrescar?.(tablas);
  }, 200);
}
async function vigilarMiDinero(tablas) {
  if (tablas.has('movimientos') || tablas.has('todo')) {
    const s = await api.miSaldo();
    if (ultimoTotal != null && s.total > ultimoTotal) {
      sonido.moneda(); vibrar([60, 40, 120]); confeti(80);
      toast(`Te cayeron ${s.total - ultimoTotal} puntos. Hasta el Niño Dios dijo: ¿y este por qué, chingados?`, 'ok');
    }
    ultimoTotal = s.total;
  }
  if (tablas.has('pujas') || tablas.has('regalos')) {
    const abiertos = (await api.regalos()).filter((r) => r.estado === 'subasta_abierta');
    for (const r of abiertos) {
      const [top] = await api.pujas(r.id);
      const voy = top?.perfil_id === yo.id;
      if (liderando.get(r.id) && !voy) { sonido.superado(); vibrar([200, 80, 200]); toast(`Te bajaron ${r.nombre} de las manos. Puja otra vez, no te me achicopales`, 'error'); }
      liderando.set(r.id, voy);
    }
  }
}

// ---------------------------------------------------------------- ENTRAR
async function vLogin() {
  document.body.dataset.ruta = 'login';
  const u = params.get('u');
  const dir = await api.directorio();
  recordarFotos(dir);
  const elegido = dir.find((d) => d.usuario === u);
  const codigo = params.get('c');
  if (elegido && elegido.registrado === false) {
    // Primera vez: entra con el código de su invitación y pasa a elegir emoji y PIN
    const p = codigo ? await api.login(elegido.usuario, codigo).catch(() => null) : null;
    if (p) {
      yo = p; recordarFotos(await api.perfiles().catch(() => []));
      history.replaceState(null, '', location.pathname + SUF + '#/registro');
      return router();
    }
    app.innerHTML = `
      <section class="login">
        <div class="colgante">${figura(elegido, 'grande')}</div>
        <h2 class="hola oro">${h(elegido.apodo)}</h2>
        <p class="sub">${codigo ? 'Esta invitación ya se usó o no es válida.' : 'Todavía no tienes PIN.'} Para entrar la primera vez, escanea el QR de invitación que te dio el admin.</p>
        <a class="nota" href="${location.pathname}${SUF}">No soy yo</a>
      </section>`;
    return;
  }
  if (!elegido) {
    app.innerHTML = `
      <section class="login">
        ${logo()}
        <p class="linea">Nochebuena</p>
        <p class="sub">Los puntos de la noche se guardan aquí. ¿Quién eres?</p>
        <div class="caras">${dir.map((d) => `<a class="cara" href="?u=${encodeURIComponent(d.usuario)}${usarDemo ? '&demo' : ''}">${retrato(d)}<b>${h(d.apodo)}</b></a>`).join('')}</div>
        ${usarDemo ? '<p class="nota">Modo demo: cualquier PIN entra</p>' : ''}
      </section>`;
    return;
  }
  let pin = '';
  app.innerHTML = `
    <section class="login">
      <div class="colgante">${figura(elegido, 'grande')}</div>
      ${esMonito(elegido) ? '' : `<h2 class="hola oro">${h(elegido.apodo)}</h2>`}
      <p class="sub">Escribe tu PIN de 4 números</p>
      <div class="pin-puntos" aria-live="polite">${'<i></i>'.repeat(4)}</div>
      <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => `<button data-k="${k}" ${k === '' ? 'disabled aria-hidden="true"' : ''} aria-label="${k === '⌫' ? 'Borrar' : k}">${k}</button>`).join('')}</div>
      <a class="nota" href="${location.pathname}${SUF}">No soy yo</a>
    </section>`;
  const puntos = $$('.pin-puntos i');
  const pinta = () => puntos.forEach((p, i) => p.classList.toggle('on', i < pin.length));
  $('.teclado').addEventListener('click', async (e) => {
    const k = e.target.closest('button')?.dataset.k;
    if (k == null || k === '') return;
    sonido.tic();
    pin = k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, 4);
    pinta();
    if (pin.length === 4) {
      const p = await intenta(() => api.login(elegido.usuario, pin));
      if (!p) { $('.pin-puntos').classList.add('tiembla'); setTimeout(() => { $('.pin-puntos').classList.remove('tiembla'); pin = ''; pinta(); }, 500); return; }
      yo = p; sonido.campanas();
      recordarFotos(await api.perfiles().catch(() => []));
      history.replaceState(null, '', location.pathname + SUF + (yo.rol === 'pantalla' ? '#/tv' : '#/'));
      router();
    }
  });
}

// ---------------------------------------------------------------- CARTERA
async function vInicio() {
  const [saldo, ranking, movs, juegos, regalos, aj] = await Promise.all([
    api.miSaldo(), api.ranking(), api.misMovimientos(), api.juegos(), api.regalos(), api.ajustes()]);
  ultimoTotal = saldo.total;
  const mio = ranking.find((r) => r.soy_yo);
  const misJuegos = juegos.filter((j) => j.arbitro_id === yo.id && j.estado !== 'terminado');
  const vivo = regalos.find((r) => r.estado === 'subasta_abierta');
  let visible = sessionStorage.getItem('saldo-visible') === '1';

  app.innerHTML = `
    <header class="cab-inicio">${logo('chico')}<button class="icono" id="salir" aria-label="Salir">${icono('salir')}</button></header>
    <div class="colgante" id="tarjeta">${figura(yo, 'grande')}</div>
    <h1 class="${esMonito(yo) ? 'sr' : 'mi-nombre oro'}">${h(nombreDe(yo))}</h1>
    <p class="mi-lugar">${tieneFoto(yo) && emojiDe(yo) ? `${h(emojiDe(yo))} ` : ''}${mio ? `${ordinal(mio.posicion)} lugar de la noche` : h(aj.nombre_evento)}</p>

    <button class="saldo" id="saldo" aria-pressed="${visible}">
      <span class="saldo-et">Tus puntos<small id="tip"></small></span>
      <b class="oro" id="num">• • •</b>
    </button>

    <a class="lugar" href="#/ranking">
      <span class="lugar-num oro">${mio ? romano(mio.posicion) : '–'}</span>
      <span class="lugar-txt"><b>La mesa de honor</b>${h(mio?.pista || '')}</span>
      ${icono('flecha')}
    </a>

    <div class="acciones">
      ${vivo ? `<a class="accion vivo" href="#/subasta">${icono('martillo')}<span>Subasta en curso<small>${h(vivo.nombre)}</small></span></a>` : ''}
      ${misJuegos.length ? `<a class="accion" href="#/arbitro">${icono('silbato')}<span>Te toca ser árbitro<small>${misJuegos.map((j) => h(j.nombre)).join(', ')}</small></span></a>` : ''}
      ${aj.revelado ? `<a class="accion" href="#/wrapped">${icono('estrella')}<span>El resumen de la noche está listo</span></a>` : ''}
    </div>

    <h2 class="titulo">Tus movimientos</h2>
    <ul class="movs">${movs.length ? movs.map(filaMov).join('') : '<li class="vacio">Todavía no tienes movimientos. Estás en ceros. Hasta el árbol de Navidad tiene más adornos que tú.</li>'}</ul>
    ${nav('')}`;

  const pintaSaldo = () => {
    const el = $('#num');
    $('#saldo').setAttribute('aria-pressed', visible);
    $('#saldo').classList.toggle('abierto', visible);
    if (visible) {
      contar(el, saldo.total);
      $('#tip').textContent = saldo.comprometido
        ? `${n(saldo.disponible)} libres · ${n(saldo.comprometido)} apartados en la subasta`
        : 'Toca para ocultarlos';
    } else { el.textContent = '• • •'; el.dataset.valor = 0; $('#tip').textContent = 'Toca para mostrarlos'; }
  };
  pintaSaldo();
  $('#saldo').onclick = () => { visible = !visible; sessionStorage.setItem('saldo-visible', visible ? '1' : '0'); sonido.tic(); pintaSaldo(); };
  $('#salir').onclick = async () => {
    if (await confirmar('<h3>¿Cerrar sesión?</h3><p>Para volver a entrar necesitas tu PIN.</p>', 'Cerrar sesión')) {
      await api.logout(); yo = null; location.hash = ''; location.search = SUF;
    }
  };
  vista.limpiar = inclinar($('#tarjeta'));
  vista.refrescar = (t) => ['movimientos', 'regalos', 'juegos', 'ajustes', 'todo'].some((x) => t.has(x)) && vInicio();
}
const filaMov = (m) => `
  <li class="${m.anulado ? 'anulado' : ''}">
    <div><b>${h(m.nota || m.tipo)}</b><small>${hace(m.creado_en)}${m.anulado ? ' · anulado' : ''}</small></div>
    <span class="monto ${m.puntos > 0 ? 'mas' : 'menos'}">${m.puntos > 0 ? '+' : '−'}${Math.abs(m.puntos)}</span>
  </li>`;

// ---------------------------------------------------------------- QUIÉN VA ARRIBA
async function vRanking() {
  app.innerHTML = `
    ${encabezado('La mesa de honor', 'Solo se muestra el orden. Los puntos de cada quien son secretos.')}
    <div id="rk"></div>
    ${nav('ranking')}`;
  const pinta = async (animar) => {
    const r = await api.ranking();
    const caja = $('#rk');
    const html = () => {
      const podio = r.filter((x) => x.posicion <= 3).slice(0, 3);
      const orden = [podio.find((x) => x.posicion === 2), podio.find((x) => x.posicion === 1), podio.find((x) => x.posicion === 3)].filter(Boolean);
      const mio = r.find((x) => x.soy_yo);
      caja.innerHTML = `
        ${r.length >= 3 ? `<div class="arbol" aria-hidden="true"><i class="guirnalda"></i>${orden.map((x) => `
          <div class="colgado p${x.posicion} ${x.soy_yo ? 'yo' : ''}">${figura(x)}${esMonito(x) ? '' : `<b>${h(x.nombre)}</b>`}<span class="oro">${romano(x.posicion)}</span></div>`).join('')}</div>` : ''}
        ${mio?.pista ? `<p class="pista">${h(mio.pista)}</p>` : ''}
        <ol class="mesa">${r.map((x) => `
        <li data-k="${x.perfil_id}" class="${x.soy_yo ? 'yo' : ''}">
          <i class="pos">${romano(x.posicion)}</i>${retrato(x)}
          <b>${h(x.nombre)}${insignia(x)}</b>${x.soy_yo ? '<small>tú</small>' : ''}
        </li>`).join('')}</ol>`;
    };
    animar ? flip(caja, html) : html();
  };
  await pinta(false);
  vista.refrescar = (t) => (t.has('movimientos') || t.has('todo')) && pinta(true);
}

// ---------------------------------------------------------------- EL REMATE
async function vSubasta(idFoco) {
  let timer;
  const pinta = async () => {
    const [regalos, saldo, perfiles] = await Promise.all([api.regalos(), yo.rol === 'pantalla' ? null : api.miSaldo(), api.perfiles()]);
    const quien = (id) => perfiles.find((p) => p.id === id);
    const lista = idFoco ? regalos.filter((r) => String(r.id) === String(idFoco)) : regalos;
    const abiertos = lista.filter((r) => r.estado === 'subasta_abierta');
    const pujasPor = Object.fromEntries(await Promise.all(abiertos.map(async (r) => [r.id, await api.pujas(r.id)])));
    abiertos.forEach((r) => liderando.set(r.id, pujasPor[r.id][0]?.perfil_id === yo.id));

    app.innerHTML = `
      ${encabezado(idFoco ? 'Regalo misterioso' : 'La subasta', saldo ? `Tienes <b>${n(saldo.disponible)}</b> puntos libres para ofertar` : '', idFoco ? `<a class="icono" href="#/subasta" aria-label="Ver todos">${icono('cerrar')}</a>` : '')}
      ${abiertos.map((r) => tarjetaSubasta(r, pujasPor[r.id], quien, saldo)).join('')}
      ${!abiertos.length && !idFoco ? '<div class="vacio">No hay ninguna subasta abierta. Cuando empiece una, aparece aquí al instante. Ve calentando el dedo, que a ti siempre te ganan.</div>' : ''}
      ${grupo('Próximos regalos', lista.filter((r) => r.estado === 'disponible'), (r) => `Desde ${n(r.precio_minimo)} puntos`)}
      ${grupo('Ya tienen dueño', lista.filter((r) => r.estado === 'vendido'), (r) => `${h(nombreDe(quien(r.ganador_id)))} · ${n(r.precio_final)} puntos`)}
      ${nav('subasta')}`;

    $$('[data-pujar]').forEach((b) => b.onclick = async () => {
      const rid = Number(b.dataset.regalo), monto = Number(b.dataset.pujar || $(`#monto-${rid}`).value);
      if (!monto) { $(`#monto-${rid}`)?.focus(); return; }
      b.disabled = true;
      const r = await intenta(() => api.pujar(rid, monto));
      b.disabled = false;
      if (r) { sonido.puja(); vibrar(40); toast(`Ofertaste ${n(monto)} puntos. Seguro te la ganan igual`, 'ok'); }
    });
    clearInterval(timer);
    timer = setInterval(() => $$('[data-cierra]').forEach(tickReloj), 250);
  };
  await pinta();
  vista.refrescar = (t) => ['pujas', 'regalos', 'movimientos', 'todo'].some((x) => t.has(x)) && pinta();
  vista.limpiar = () => clearInterval(timer);
}
function grupo(titulo, items, extra) {
  if (!items.length) return '';
  return `<h2 class="titulo">${titulo}</h2><div class="mini-regalos">${items.map((r) => `
    <a class="mini" href="#/regalo/${r.id}"><span class="mini-em" aria-hidden="true">${h(r.emoji)}</span><b>${h(r.nombre)}</b><small>${extra(r)}</small></a>`).join('')}</div>`;
}
function tarjetaSubasta(r, pujas, quien, saldo) {
  const top = pujas[0];
  const lider = top && quien(top.perfil_id);
  const voy = top?.perfil_id === yo.id;
  const minimo = top ? top.monto + r.incremento_minimo : r.precio_minimo;
  const opciones = [...new Set([minimo, minimo + r.incremento_minimo * 2, minimo + 5])].filter((m) => !saldo || m <= saldo.disponible);
  return `
    <article class="remate ${voy ? 'ganando' : ''}">
      <div class="rem-cab">
        <span class="rem-emoji" aria-hidden="true">${h(r.emoji)}</span>
        <div><span class="en-vivo">En vivo</span><h2>${h(r.nombre)}</h2><p>${h(r.descripcion || 'Nadie sabe qué es')}</p></div>
      </div>
      ${r.cierra_en ? `<div class="cuenta" data-cierra="${r.cierra_en}" data-regalo="${r.id}"><span class="cuenta-txt">Se cierra en</span><b>–</b><div class="cuenta-barra"><i></i></div></div>` : ''}
      <div class="rem-puja">
        <span>${top ? 'Oferta más alta' : 'Precio de salida'}</span>
        <strong class="oro">${n(top ? top.monto : r.precio_minimo)}</strong>
        <em>${top ? (voy ? 'Vas ganando tú. Disfrútalo, que no te va a durar' : `${retrato(lider || {})} Va ganando ${h(nombreDe(lider))}`) : 'Nadie ha ofertado. Aquí hay más gallinas que en el corral del abuelo'}</em>
      </div>
      ${saldo && !voy ? `
        <div class="rem-botones">
          ${opciones.map((m) => `<button class="btn" data-regalo="${r.id}" data-pujar="${m}">Ofrecer ${m}</button>`).join('')}
          <div class="otro"><label class="sr" for="monto-${r.id}">Otra cantidad</label><input id="monto-${r.id}" type="number" inputmode="numeric" min="${minimo}" placeholder="Otra cantidad"><button class="btn sec" data-regalo="${r.id}" data-pujar="">Ofrecer</button></div>
        </div>
        ${!opciones.length ? `<p class="nota">No te alcanza ni para la oferta mínima (${n(minimo)}). Ni modo, ve a llorarle al Niño Dios</p>` : ''}` : ''}
      ${pujas.length ? `<ul class="historial">${pujas.slice(0, 5).map((p) => `<li><span>${h(nombreDe(quien(p.perfil_id)))}</span><b>${n(p.monto)}</b><small>${hace(p.creado_en)}</small></li>`).join('')}</ul>` : ''}
    </article>`;
}
const cerrando = new Set();
const totalReloj = new Map();
function tickReloj(el) {
  const restan = Math.max(0, Date.parse(el.dataset.cierra) - Date.now());
  const s = Math.ceil(restan / 1000);
  const total = Math.max(totalReloj.get(el.dataset.regalo) || 0, restan, 1000);
  totalReloj.set(el.dataset.regalo, total);
  el.querySelector('b').textContent = s > 0 ? `${s} s` : '¡Tres!';
  el.querySelector('.cuenta-barra i').style.transform = `scaleX(${restan / total})`;
  el.querySelector('.cuenta-txt').textContent = s > 10 ? 'Se cierra en' : s > 6 ? '¡A la una…!' : s > 3 ? '¡A las dos…!' : '¡Y a las…!';
  el.classList.toggle('urgente', s <= 10);
  if (restan === 0 && !cerrando.has(el.dataset.regalo)) {
    cerrando.add(el.dataset.regalo);
    setTimeout(async () => {
      try { const r = await api.cerrarSubasta(Number(el.dataset.regalo)); if (r?.vendido) celebrarVenta(r); } catch { /* otro ya lo cerró */ }
      cerrando.delete(el.dataset.regalo);
    }, 400 + Math.random() * 600);
  }
}
function celebrarVenta(r) {
  sonido.martillo();
  const soyYo = r.ganador === nombreDe(yo);
  if (soyYo) { confeti(160); vibrar([100, 50, 100, 50, 300]); }
  toast(soyYo ? `Es tuyo, por ${n(r.monto)} puntos. Nadie te lo quita, aunque te lo mereces menos que otros` : `Vendido a ${r.ganador} por ${n(r.monto)} puntos. Y eso que ni lo necesitaba`, soyYo ? 'ok' : 'info');
}

// ---------------------------------------------------------------- ÁRBITRO
async function vArbitro(idJuego) {
  const [juegos, perfiles] = await Promise.all([api.juegos(), api.perfiles()]);
  const mios = juegos.filter((j) => j.arbitro_id === yo.id || yo.rol === 'admin');
  const juego = idJuego && juegos.find((j) => String(j.id) === String(idJuego));
  const quien = (id) => perfiles.find((p) => p.id === id);
  if (!juego) {
    app.innerHTML = `
      ${encabezado('Árbitro', 'Tú registras quién ganó cada juego.')}
      ${mios.length ? `<div class="juegos">${mios.map((j) => `
        <a class="juego ${j.estado}" href="${j.estado === 'terminado' ? '#/arbitro' : `#/arbitro/${j.id}`}">
          <span class="juego-em" aria-hidden="true">${h(j.emoji)}</span>
          <span><b>${h(j.nombre)}</b><small>${j.estado === 'terminado' ? 'Ya quedó registrado' : `Árbitro: ${h(nombreDe(quien(j.arbitro_id)))}`}</small></span>
          <em class="oro">${Object.values(j.tabla_puntos).join(' · ')}</em>
        </a>`).join('')}</div>` : '<div class="vacio">Esta noche no te toca ser árbitro. Te salvaste: con lo transa que eres, ya estarías cobrando comisión.</div>'}
      ${nav('mas')}`;
    vista.refrescar = (t) => t.has('juegos') && vArbitro();
    return;
  }
  if (juego.estado === 'terminado') { toast('Ese juego ya quedó registrado', 'info'); location.hash = '#/arbitro'; return; }
  if (!(juego.arbitro_id === yo.id || yo.rol === 'admin')) {
    app.innerHTML = `<div class="vacio">El árbitro de ${h(juego.nombre)} es ${h(nombreDe(quien(juego.arbitro_id)))}.<br><a href="#/">Volver a mi cartera</a></div>`; return;
  }

  const lugares = Object.keys(juego.tabla_puntos).length;
  const elegidos = [];
  const candidatos = perfiles.filter((p) => p.participa && p.id !== yo.id);
  app.innerHTML = `
    ${encabezado(`${h(juego.nombre)}`, 'Toca a los ganadores en orden: primero, segundo, tercero', `<a class="icono" href="#/arbitro" aria-label="Regresar">${icono('cerrar')}</a>`)}
    <div class="tabla-pts">${Object.entries(juego.tabla_puntos).map(([l, p]) => `<span>${ordinal(Number(l))} lugar<b class="oro">+${p}</b></span>`).join('')}</div>
    <div class="caras elegir">${candidatos.map((p) => `<button class="cara" data-id="${p.id}" aria-pressed="false"><i class="lugar-ficha"></i>${retrato(p)}<b>${h(nombreDe(p))}</b></button>`).join('')}</div>
    <p class="nota">Tú no apareces porque el árbitro no puede premiarse. Sí, ya pensamos en esa trampa. Te conocemos.</p>
    <button class="btn grande" id="registrar" disabled>Registrar ganadores</button>
    ${nav('mas')}`;
  const pinta = () => {
    $$('.elegir .cara').forEach((b) => {
      const i = elegidos.indexOf(b.dataset.id);
      b.classList.toggle('on', i >= 0);
      b.setAttribute('aria-pressed', i >= 0);
      b.querySelector('.lugar-ficha').textContent = i >= 0 ? romano(i + 1) : '';
    });
    $('#registrar').disabled = !elegidos.length;
  };
  $('.elegir').onclick = (e) => {
    const b = e.target.closest('.cara'); if (!b) return;
    const i = elegidos.indexOf(b.dataset.id);
    if (i >= 0) elegidos.splice(i, 1); else if (elegidos.length < lugares) elegidos.push(b.dataset.id);
    else toast(`Solo se premian ${lugares} lugares`, 'info');
    sonido.tic(); pinta();
  };
  $('#registrar').onclick = async () => {
    const resumen = elegidos.map((id, i) => `<li><span>${romano(i + 1)} · ${h(nombreDe(quien(id)))}</span><b>+${juego.tabla_puntos[i + 1]}</b></li>`).join('');
    if (!(await confirmar(`<h3>¿Así quedó?</h3><ul class="resumen">${resumen}</ul><p class="nota">Una vez registrado no se puede cambiar; solo el admin puede anularlo.</p>`, 'Registrar', 'Revisar'))) return;
    if (await intenta(() => api.registrarResultado(juego.id, elegidos), 'Listo, los puntos ya se repartieron')) {
      confeti(); sonido.campanas(); location.hash = '#/arbitro';
    }
  };
}

// ---------------------------------------------------------------- MÁS
async function vMas() {
  const [aj, juegos] = await Promise.all([api.ajustes(), api.juegos()]);
  const esArbitro = yo.rol === 'admin' || juegos.some((j) => j.arbitro_id === yo.id);
  app.innerHTML = `
    ${encabezado('Más', h(aj.nombre_evento))}
    <div class="lista-mas">
      ${esArbitro ? `<a href="#/arbitro">${icono('silbato')}<span>Árbitro<small>Registrar quién ganó un juego</small></span></a>` : ''}
      <a href="#/recibo">${icono('recibo')}<span>Mi recibo de nómina<small>Percepciones, deducciones y el SAT navideño</small></span></a>
      ${aj.revelado || yo.rol === 'admin'
        ? `<a href="#/wrapped">${icono('estrella')}<span>El resumen de la noche<small>La estrella de la noche, el más espléndido…</small></span></a>`
        : `<div class="off">${icono('candado')}<span>El resumen de la noche<small>Se revela al final de la noche</small></span></div>`}
      <a href="#/registro">${icono('ajuste')}<span>Mi emoji y mi PIN<small>Cámbialos cuando quieras</small></span></a>
      ${yo.rol === 'admin' ? `<a href="#/tv">${icono('tele')}<span>Modo pantalla<small>Para proyectar en la sala</small></span></a>` : ''}
      ${yo.rol === 'admin' ? `<a href="#/admin">${icono('panel')}<span>Panel del admin<small>Juegos, subasta, puntos, fotos y QR</small></span></a>` : ''}
      <button id="instalar">${icono('instalar')}<span>Instalar como app<small>En la pantalla de inicio de tu celular</small></span></button>
    </div>
    ${nav('mas')}`;
  $('#instalar').onclick = () => {
    if (window.__instalar) { window.__instalar.prompt(); return; }
    confirmar('<h3>Instálala como app</h3><p><b>iPhone:</b> en Safari, botón Compartir → “Agregar a inicio”.</p><p><b>Android:</b> en Chrome, menú ⋮ → “Instalar app”.</p>', 'Entendido', 'Cerrar');
  };
}

// ---------------------------------------------------------------- REGISTRO: emoji y PIN propios
const EMOJIS = ['🎅', '🤶', '🧝', '⛄', '🦌', '🎄', '⭐', '🎁', '🔔', '🕯️', '❄️', '🍪', '☕', '🍷', '🥂', '🌮', '🫔', '🍫',
  '🦊', '🐻', '🐧', '🦉', '🐱', '🐶', '🦄', '🐸', '👑', '💎', '🎩', '🎸', '⚽', '🎮', '📚', '🌹', '🌵', '🚀'];
async function vRegistro() {
  const primera = yo.registrado === false;
  let emoji = primera ? null : yo.emoji, pin = '', confirma = null;
  const pintar = () => {
    if (!emoji || emoji === 'elegir') {
      app.innerHTML = `
        <section class="registro">
          ${primera ? `<p class="linea">Bienvenido</p><h1 class="hola oro">${h(nombreDe(yo))}</h1>` : encabezado('Mi emoji y mi PIN', 'Elige el que más te guste')}
          <p class="sub">${primera ? 'Antes de entrar, elige tu emoji. Saldrá junto a tu nombre en la mesa de honor.' : ''}</p>
          <div class="emojis" role="list">${EMOJIS.map((e) => `<button role="listitem" data-e="${e}" class="${e === yo.emoji && !primera ? 'on' : ''}" aria-label="Elegir ${e}">${e}</button>`).join('')}</div>
          ${primera ? '' : `<button class="btn sec grande" id="solo-pin">Dejar mi emoji y cambiar solo el PIN</button>`}
        </section>`;
      $$('.emojis button').forEach((b) => b.onclick = () => { sonido.tic(); emoji = b.dataset.e; pintar(); });
      $('#solo-pin') && ($('#solo-pin').onclick = () => { emoji = yo.emoji; pintar(); });
      return;
    }
    const paso = confirma == null ? 'Ahora escribe tu PIN de 4 números' : 'Escríbelo otra vez para confirmar';
    app.innerHTML = `
      <section class="login registro">
        <button class="emoji-grande" id="otro" aria-label="Cambiar emoji">${h(emoji)}</button>
        <p class="sub">${paso}<br><small class="nota">Solo tú lo vas a saber. Te lo pide cada vez que entres.</small></p>
        <div class="pin-puntos" aria-live="polite">${'<i></i>'.repeat(4)}</div>
        <div class="teclado">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map((k) => `<button data-k="${k}" ${k === '' ? 'disabled aria-hidden="true"' : ''} aria-label="${k === '⌫' ? 'Borrar' : k}">${k}</button>`).join('')}</div>
        ${primera ? '' : '<a class="nota" href="#/mas">Cancelar</a>'}
      </section>`;
    $('#otro').onclick = () => { emoji = 'elegir'; pin = ''; confirma = null; pintar(); };
    const puntos = $$('.pin-puntos i');
    const marca = () => puntos.forEach((p, i) => p.classList.toggle('on', i < pin.length));
    const sacude = () => { $('.pin-puntos').classList.add('tiembla'); setTimeout(() => { pin = ''; pintar(); }, 450); };
    $('.teclado').addEventListener('click', async (e) => {
      const k = e.target.closest('button')?.dataset.k;
      if (k == null || k === '') return;
      sonido.tic();
      pin = k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, 4);
      marca();
      if (pin.length < 4) return;
      if (confirma == null) {
        if (/^(\d)\1{3}$/.test(pin) || ['1234', '4321', '0123', '9876'].includes(pin)) { toast('Ese PIN lo adivina hasta el borracho de la fiesta. Pon uno que no sea una pendejada.', 'error'); return sacude(); }
        confirma = pin; pin = ''; return pintar();
      }
      if (pin !== confirma) { toast('No coinciden. Son 4 putos números, no una tesis. Otra vez.', 'error'); confirma = null; return sacude(); }
      const listo = await intenta(() => api.registrar(pin, emoji));
      if (!listo) { confirma = null; return sacude(); }
      yo = listo; recordarFotos(await api.perfiles().catch(() => []));
      sonido.campanas(); if (primera) confeti();
      toast(primera ? 'Listo, ya estás en la mesa. Prepárate para que te humillen' : 'Guardado', 'ok');
      location.hash = '#/';
    });
  };
  pintar();
}

// ---------------------------------------------------------------- RECIBO DE NÓMINA
async function vRecibo() {
  const [movs, saldo, aj] = await Promise.all([api.misMovimientos(), api.miSaldo(), api.ajustes()]);
  const vivos = movs.filter((m) => !m.anulado).reverse();
  const perc = vivos.filter((m) => m.puntos > 0), ded = vivos.filter((m) => m.puntos < 0);
  const suma = (a) => a.reduce((s, m) => s + m.puntos, 0);
  const folio = `PN-${String(hashCode(yo.id + vivos.length)).slice(0, 8)}`;
  const concepto = { premio: 'P001 Premio', bono: 'P002 Aguinaldo', ajuste: 'P003 Ajuste', compra: 'D001 Regalo', impuesto: 'D002 SAT navideño' };
  const sello = Array.from({ length: 3 }, (_, i) => btoa(unescape(encodeURIComponent(folio + yo.id + i))).replace(/=/g, '')).join('').slice(0, 120);
  app.innerHTML = `
    ${encabezado('Mi recibo', 'Comprobante fiscal… más o menos', `<button class="icono no-print" onclick="print()" aria-label="Imprimir">${icono('imprimir')}</button>`)}
    <article class="recibo">
      <div class="r-cab">
        <div><b>BANCO DEL BOLO S. DE R.L. DE C.V.</b><small>RFC: BOLO-251224-PZ4 · Régimen: Posadas y tamales</small><small>Sucursal única: la casa de la abue</small></div>
      </div>
      <h2>Recibo de nómina navideña</h2>
      <div class="r-datos">
        <span>Empleado(a)<b>${h(yo.nombre)}</b></span><span>Puesto<b>${yo.rol === 'admin' ? 'Duende en Jefe' : 'Duende de Juegos'}</b></span>
        <span>Periodo<b>${h(aj.nombre_evento)}</b></span><span>Folio<b>${folio}</b></span>
      </div>
      <div class="r-cols">
        <section><h4>Percepciones</h4>${perc.map((m) => `<p><span>${concepto[m.tipo]} · ${h(m.nota || '')}</span><b>${m.puntos}</b></p>`).join('') || '<p><span>Nada todavía</span><b>0</b></p>'}
          <p class="r-total"><span>Total percepciones</span><b>${suma(perc)}</b></p></section>
        <section><h4>Deducciones</h4>${ded.map((m) => `<p><span>${concepto[m.tipo] || 'D003 Ajuste'} · ${h(m.nota || '')}</span><b>${-m.puntos}</b></p>`).join('')}
          <p><span>ISR (Impuesto Sobre Regalos) · exento porque es Navidad</span><b>0</b></p>
          <p><span>Cuota del Sindicato de Renos</span><b>0</b></p>
          <p><span>Descuento por tamales de más</span><b>0</b></p>
          <p class="r-total"><span>Total deducciones</span><b>${-suma(ded)}</b></p></section>
      </div>
      <div class="r-neto"><span>Neto a pagar</span><b>${n(saldo.total)} puntos</b></div>
      ${saldo.comprometido ? `<p class="nota">De esos, ${n(saldo.comprometido)} están apartados en el remate.</p>` : ''}
      <div class="r-pie">
        <div class="r-qr" aria-hidden="true">${Array.from({ length: 49 }, (_, i) => `<i class="${(hashCode(folio + i) & 1) ? 'n' : ''}"></i>`).join('')}</div>
        <div><small>Sello digital del SAT (Santa Administración Tributaria)</small><code>${sello}</code>
        <small>Representación impresa de un CFDI navideño. Recibí de conformidad mis puntos y mi abrazo.</small>
        <div class="r-firma">Firma del empleado(a)</div></div>
      </div>
    </article>
    ${nav('mas')}`;
}

// ---------------------------------------------------------------- EL RESUMEN DE LA NOCHE
async function vWrapped() {
  const [w, aj, perfiles] = await Promise.all([api.wrapped(), api.ajustes(), api.perfiles().catch(() => [])]);
  recordarFotos(perfiles);
  const premio = (titulo, p, linea, emoji) => `
    <div class="w-premio"><div class="colgante">${emoji ? `<i class="hilo"></i><span class="esfera grande"><i class="esf-cap" aria-hidden="true"></i><span class="retrato sin emo" aria-hidden="true">${h(emoji)}</span></span>` : figura(p, 'grande')}</div>
    <p class="w-titulo">${titulo}</p>${!emoji && esMonito(p) ? '' : `<h2 class="w-quien oro">${h(p.nombre)}</h2>`}<p class="w-linea">${linea}</p></div>`;
  const pl = (k, uno, varios) => (k === 1 ? uno : varios);
  const slides = [
    `<div class="w-intro">${logo()}<p class="w-script">El resumen de la noche</p><p>${h(aj.nombre_evento)}. Aquí no se perdona nada, y menos a los que perdieron. Toca para continuar.</p></div>`,
    `<div class="w-intro"><p class="w-chico">Esta noche se repartieron</p><div class="w-gigante oro">${n(w.totales.puntos_repartidos)}</div><p>puntos en ${w.totales.juegos} ${pl(w.totales.juegos, 'juego', 'juegos')}, con ${w.totales.pujas} ${pl(w.totales.pujas, 'oferta', 'ofertas')} en la subasta. Hubo quien se lo tomó como si le fuera la vida en ello. Qué pena.</p></div>`,
    w.mvp && premio('La estrella de la noche', w.mvp, `Ganó ${n(w.mvp.valor)} puntos en ${w.mvp.premios} ${pl(w.mvp.premios, 'juego', 'juegos')}. Ya párale, que los demás también venían a jugar.`),
    w.remontada && premio('La resurrección', w.remontada, `Subió ${w.remontada.valor} ${pl(w.remontada.valor, 'lugar', 'lugares')} desde el fondo. Iba tan hasta abajo que cualquier cosa contaba como subir.`),
    w.gastador && premio('El que no sabe ahorrar', w.gastador, `Soltó ${n(w.gastador.valor)} puntos en la subasta. Los soltó como si crecieran en el árbol. Así se explica todo.`),
    w.tacano && premio('El más codo', w.tacano, `Guardó ${n(w.tacano.valor)} puntos sin gastar ni uno. Se va a morir con ellos y ni así los va a disfrutar.`),
    w.regalo && premio('El regalo que causó pleitos', w.regalo, `${w.regalo.valor} ${pl(w.regalo.valor, 'oferta', 'ofertas')}. Se acabó la paz de Nochebuena y se vio quién quiere a quién.`, w.regalo.emoji || '🎁'),
    w.pujador && premio('El dedo más rápido', w.pujador, `Ofertó ${w.pujador.valor} ${pl(w.pujador.valor, 'vez', 'veces')}. Ya le salió callo en el pulgar; en el cerebro, nada.`),
    `<div class="w-final"><p class="w-script">La tabla de la verdad</p>
      <ol class="w-tabla">${w.tabla.map((g, k) => `<li><i class="oro">${romano(k + 1)}</i>${retrato(g)}<span>${h(g.nombre)}<small>ganó ${g.ganado} · gastó ${g.gastado}</small></span><b class="oro">${g.saldo}</b></li>`).join('')}</ol>
      <p>Feliz Navidad, familia. Los de abajo pueden fingir que no les importó, pero ya quedó registrado.</p></div>`,
  ].filter(Boolean);
  let i = 0, auto;
  app.innerHTML = `<section class="wrapped"><div class="w-barras">${slides.map(() => '<i><b></b></i>').join('')}</div><div id="w-slide" aria-live="polite"></div>
    <a class="icono w-cerrar" href="#/${yo.rol === 'pantalla' ? 'tv' : ''}" aria-label="Cerrar">${icono('cerrar')}</a></section>`;
  const ir = (k) => {
    i = Math.max(0, Math.min(slides.length - 1, k));
    $('#w-slide').innerHTML = slides[i];
    $$('.w-barras i').forEach((b, x) => b.className = x < i ? 'hecho' : x === i ? 'ahora' : '');
    if (i === 2 || i === slides.length - 1) confeti(100);
    sonido.tic();
    clearTimeout(auto); auto = setTimeout(() => i < slides.length - 1 && ir(i + 1), 7000);
  };
  $('.wrapped').onclick = (e) => { if (e.target.closest('.w-cerrar')) return; ir(e.clientX < innerWidth / 3 ? i - 1 : i + 1); };
  const teclas = (e) => { if (e.key === 'ArrowRight') ir(i + 1); if (e.key === 'ArrowLeft') ir(i - 1); };
  addEventListener('keydown', teclas);
  ir(0);
  vista.limpiar = () => { clearTimeout(auto); removeEventListener('keydown', teclas); };
}

// ---------------------------------------------------------------- MODO TELE
const BURLAS_TV = [
  'Mientras tanto, alguien ya está pensando en hacer trampa.',
  'Si ves tu lugar y te da pena, la solución es ganar un juego.',
  'Los puntos no se acaban, pero la paciencia de la familia sí.',
  'Hay quien guarda sus puntos y hay quien guarda rencor. Casi siempre es la misma persona.',
  'El último lugar también es un lugar. Uno muy triste, pero lugar.',
  'Si no estás en la tabla de arriba, no digas que fue mala suerte.',
  'Alguien por ahí ya se cree ganador. Que disfrute el momento.',
];
async function vTV() {
  document.body.dataset.ruta = 'tv';
  let timer;
  const pinta = async (tablas) => {
    const [rk, regalos, eventos, aj, perfiles] = await Promise.all([api.ranking(), api.regalos(), api.eventos(8), api.ajustes(), api.perfiles()]);
    recordarFotos(perfiles);
    if (aj.revelado && !sessionStorage.getItem('tv-resumen-visto')) { sessionStorage.setItem('tv-resumen-visto', '1'); location.hash = '#/wrapped'; return; }
    const quien = (id) => perfiles.find((p) => p.id === id);
    const vivo = regalos.find((r) => r.estado === 'subasta_abierta');
    const burla = BURLAS_TV[Math.floor(Math.random() * BURLAS_TV.length)];
    const pujas = vivo ? await api.pujas(vivo.id) : [];
    const top = pujas[0];
    if (!$('.tv')) {
      app.innerHTML = `<section class="tv">
        <header>${logo('chico')}<div class="tv-hora oro" id="hora"></div></header>
        <div class="tv-grid"><div class="tv-rk"><h2 class="oro">La mesa de honor</h2><p class="tv-burla">Los de abajo ya saben quiénes son.</p><ol id="tv-rk"></ol></div><div class="tv-centro" id="tv-centro"></div></div>
        <div class="tv-ticker"><div id="ticker"></div></div></section>`;
    }
    flip($('#tv-rk'), () => {
      $('#tv-rk').innerHTML = rk.map((x) => `<li data-k="${x.perfil_id}" class="p${x.posicion}"><i class="pos oro">${romano(x.posicion)}</i>${retrato(x)}<b>${h(x.nombre)}${insignia(x)}</b></li>`).join('');
    });
    $('#tv-centro').innerHTML = vivo ? `
      <div class="tv-remate">
        <span class="en-vivo">Subasta en vivo</span>
        <div class="tv-regalo" aria-hidden="true">${h(vivo.emoji)}</div><h2>${h(vivo.nombre)}</h2><p>${h(vivo.descripcion || '')}</p>
        <div class="tv-puja"><span>${top ? 'Oferta más alta' : 'Precio de salida'}</span><strong class="oro">${n(top ? top.monto : vivo.precio_minimo)}</strong>
          <em>${top ? `${retrato(quien(top.perfil_id) || {})} Va ganando ${h(nombreDe(quien(top.perfil_id)))}` : 'Saquen sus celulares, que esto no se gana mirando'}</em></div>
        ${vivo.cierra_en ? `<div class="cuenta" data-cierra="${vivo.cierra_en}" data-regalo="${vivo.id}"><span class="cuenta-txt">Se cierra en</span><b>–</b><div class="cuenta-barra"><i></i></div></div>` : ''}
      </div>` : `
      <div class="tv-espera"><div class="tv-icono">${icono('regalo')}</div>
        <h2>${regalos.filter((r) => r.estado === 'vendido').length} regalos ya tienen dueño. Faltan ${regalos.filter((r) => r.estado === 'disponible').length}.</h2>
        <p class="tv-burla">${h(burla)}</p><p>Escanea tu código QR para abrir tu cartera</p></div>`;
    $('#ticker').innerHTML = eventos.map((e) => `<span>${h(e.mensaje)}</span>`).join('<i aria-hidden="true">✦</i>');
    if (tablas?.has('eventos') && eventos[0]) {
      const e = eventos[0];
      if (e.tipo === 'vendido') { sonido.martillo(); confeti(200); } else if (e.tipo === 'premio' || e.tipo === 'bono') sonido.moneda();
      mostrarAnuncio(e);
    }
    if (tablas?.has('pujas') && top) { sonido.puja(); $('.tv-puja strong')?.animate([{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 500 }); }
  };
  await pinta();
  timer = setInterval(() => {
    $$('[data-cierra]').forEach(tickReloj);
    const hr = $('#hora'); if (hr) hr.textContent = new Date().toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
  }, 250);
  vista.refrescar = pinta;
  vista.limpiar = () => clearInterval(timer);
}
function mostrarAnuncio(e) {
  const a = document.createElement('div');
  a.className = 'anuncio';
  a.innerHTML = `<p>${h(e.mensaje)}</p>`;
  document.body.appendChild(a);
  setTimeout(() => a.remove(), 4500);
}

// ---------------------------------------------------------------- PANEL DEL ADMIN
async function vAdmin(tab = 'subastas') {
  if (yo.rol !== 'admin') { location.hash = '#/'; return; }
  const tabs = [['subastas', 'Subasta'], ['juegos', 'Juegos'], ['puntos', 'Puntos'], ['fotos', 'Fotos'], ['libro', 'Libro'], ['qr', 'QR y NFC'], ['evento', 'Final']];
  app.innerHTML = `
    ${encabezado('Panel del admin', 'Solo tú ves esta sección')}
    <div class="tabs" role="tablist">${tabs.map(([k, t]) => `<a role="tab" aria-selected="${k === tab}" href="#/admin/${k}" class="${k === tab ? 'on' : ''}">${t}</a>`).join('')}</div>
    <div id="panel"></div>${nav('mas')}`;
  const panel = $('#panel');
  const perfiles = await api.perfiles();
  recordarFotos(perfiles);
  const jugadores = perfiles.filter((p) => p.participa);
  const opcionesPerfil = (sel) => jugadores.map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${h(nombreDe(p))}</option>`).join('');
  const recargar = () => vAdmin(tab);
  const estadoTxt = { oculto: 'Oculto', disponible: 'Listo para subastar', subasta_abierta: 'En subasta', vendido: 'Vendido' };

  if (tab === 'subastas') {
    const [regalos, aj] = await Promise.all([api.regalos(), api.ajustes()]);
    panel.innerHTML = `
      <ul class="adm-lista">${regalos.map((r) => `
        <li><span class="mini-em">${h(r.emoji)}</span><div><b>${h(r.nombre)}</b><small>${estadoTxt[r.estado]} · sale en ${r.precio_minimo}, sube de ${r.incremento_minimo} en ${r.incremento_minimo}${r.precio_final ? ` · se vendió en ${r.precio_final}` : ''}</small></div>
        <div class="adm-bts">
          ${r.estado === 'oculto' ? `<button data-a="mostrar" data-id="${r.id}">${icono('ojo')} Mostrar</button>` : ''}
          ${r.estado === 'disponible' ? `<button data-a="ocultar" data-id="${r.id}" aria-label="Esconder">${icono('oculto')}</button><button data-a="abrir" data-id="${r.id}">${icono('play')} Abrir</button><button data-a="abrirT" data-id="${r.id}">${icono('reloj')} Con reloj (${aj.segundos_subasta} s)</button>` : ''}
          ${r.estado === 'subasta_abierta' ? `<button class="peligro" data-a="cerrar" data-id="${r.id}">${icono('martillo')} ¡Vendido!</button>` : ''}
          ${['oculto', 'disponible'].includes(r.estado) ? `<button data-a="borrar" data-id="${r.id}" aria-label="Borrar">${icono('basura')}</button>` : ''}
        </div></li>`).join('')}</ul>
      <form class="forma" id="f-regalo"><h3>Agregar regalo</h3>
        <div class="fila"><label class="corto">Emoji<input name="emoji" value="🎁" maxlength="4"></label><label>Nombre que van a ver<input name="nombre" required></label></div>
        <label>Pista misteriosa<input name="descripcion" placeholder="Ej. Huele rico y cabe en una mano"></label>
        <div class="fila"><label>Sale en<input name="precio_minimo" type="number" value="5" min="1"></label><label>Sube de<input name="incremento_minimo" type="number" value="1" min="1"></label></div>
        <button class="btn">Agregar regalo (queda oculto)</button></form>`;
    panel.onclick = async (e) => {
      const b = e.target.closest('[data-a]'); if (!b) return;
      const id = Number(b.dataset.id), a = b.dataset.a;
      if (a === 'mostrar') await intenta(() => api.estadoRegalo(id, 'disponible'));
      if (a === 'ocultar') await intenta(() => api.estadoRegalo(id, 'oculto'));
      if (a === 'abrir') await intenta(() => api.abrirSubasta(id, null), 'Subasta abierta');
      if (a === 'abrirT') await intenta(() => api.abrirSubasta(id, aj.segundos_subasta), 'Subasta abierta con reloj');
      if (a === 'cerrar' && await confirmar('<h3>¿Cerrar la subasta?</h3><p>Se lo lleva quien tenga la oferta más alta.</p>', 'Vendido')) {
        const r = await intenta(() => api.cerrarSubasta(id)); if (r?.vendido) celebrarVenta(r); else if (r) toast('Nadie ofertó; regresa a la lista. Ni regalado lo quieren, y eso que es Navidad', 'info');
      }
      if (a === 'borrar' && await confirmar('<h3>¿Borrar este regalo?</h3>', 'Borrar')) await intenta(() => api.borrarRegalo(id));
      recargar();
    };
    $('#f-regalo').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      f.precio_minimo = Number(f.precio_minimo); f.incremento_minimo = Number(f.incremento_minimo);
      if (await intenta(() => api.crearRegalo({ ...f, estado: 'oculto' }), 'Regalo agregado')) recargar();
    };
  }

  if (tab === 'juegos') {
    const juegos = await api.juegos();
    panel.innerHTML = `
      <ul class="adm-lista">${juegos.map((j) => `
        <li><span class="mini-em">${h(j.emoji)}</span><div><b>${h(j.nombre)}</b><small>${j.estado === 'terminado' ? 'Ya se jugó' : 'Pendiente'} · ${Object.entries(j.tabla_puntos).map(([l, p]) => `${l}.º +${p}`).join(', ')}</small>
          ${j.estado !== 'terminado' ? `<label class="sr" for="arb-${j.id}">Árbitro</label><select id="arb-${j.id}" data-arbitro="${j.id}"><option value="">Sin árbitro</option>${opcionesPerfil(j.arbitro_id)}</select>` : ''}</div>
        <div class="adm-bts">${j.estado !== 'terminado' ? `<a class="boton" href="#/arbitro/${j.id}">${icono('silbato')} Registrar</a><button data-borrar="${j.id}" aria-label="Borrar">${icono('basura')}</button>` : ''}</div></li>`).join('')}</ul>
      <form class="forma" id="f-juego"><h3>Agregar juego</h3>
        <div class="fila"><label class="corto">Emoji<input name="emoji" value="🎲" maxlength="4"></label><label>Nombre del juego<input name="nombre" required></label></div>
        <label>Descripción<input name="descripcion"></label>
        <label>Árbitro<select name="arbitro_id"><option value="">Sin árbitro</option>${opcionesPerfil()}</select></label>
        <div class="fila"><label>1.er lugar<input name="p1" type="number" value="10"></label><label>2.º<input name="p2" type="number" value="6"></label><label>3.er<input name="p3" type="number" value="3"></label></div>
        <button class="btn">Agregar juego</button></form>`;
    $$('[data-arbitro]').forEach((s) => s.onchange = () => intenta(() => api.actualizarJuego(Number(s.dataset.arbitro), { arbitro_id: s.value || null }), 'Árbitro asignado'));
    $$('[data-borrar]').forEach((b) => b.onclick = async () => { if (await confirmar('<h3>¿Borrar este juego?</h3>', 'Borrar')) { await intenta(() => api.borrarJuego(Number(b.dataset.borrar))); recargar(); } });
    $('#f-juego').onsubmit = async (e) => {
      e.preventDefault();
      const f = Object.fromEntries(new FormData(e.target));
      const tabla = {}; [f.p1, f.p2, f.p3].forEach((p, i) => Number(p) > 0 && (tabla[i + 1] = Number(p)));
      if (await intenta(() => api.crearJuego({ nombre: f.nombre, emoji: f.emoji, descripcion: f.descripcion, arbitro_id: f.arbitro_id || null, tabla_puntos: tabla }), 'Juego agregado')) recargar();
    };
  }

  if (tab === 'puntos') {
    const s = await api.saldosAdmin();
    panel.innerHTML = `
      <div class="forma"><h3>Puntos de cada quien</h3><p class="nota">Solo tú lo ves. Cuida que nadie se asome.</p>
        <table class="tabla"><tr><th scope="col">Quién</th><th scope="col">Trae</th><th scope="col">Apartado</th><th scope="col">Libre</th></tr>
        ${s.map((x) => `<tr><td>${h(x.nombre)}</td><td>${x.total}</td><td>${x.comprometido}</td><td><b>${x.disponible}</b></td></tr>`).join('')}</table></div>
      <form class="forma" id="f-ajuste"><h3>Dar o quitar puntos</h3>
        <label>A quién<select name="perfil">${opcionesPerfil()}</select></label>
        <div class="fila"><label>Puntos<input name="puntos" type="number" placeholder="5 o -3" required></label><label>Tipo<select name="tipo"><option value="bono">Bono</option><option value="ajuste">Ajuste</option><option value="impuesto">Multa</option></select></label></div>
        <label>Motivo (lo verá en su cartera)<input name="nota" required placeholder="Ej. Por ayudar a lavar los trastes"></label><button class="btn">Aplicar</button></form>
      <form class="forma" id="f-lluvia"><h3>${icono('lluvia')} Regalo para todos</h3><p class="nota">Todos reciben los mismos puntos al mismo tiempo.</p>
        <div class="fila"><label class="corto">Puntos<input name="puntos" type="number" value="5" min="1"></label><label>Motivo<input name="nota" value="Porque es Navidad" required></label></div><button class="btn">Repartir</button></form>
      <form class="forma" id="f-sat"><h3>${icono('recibo')} Llegó el SAT navideño</h3><p class="nota">Cobra un porcentaje de los puntos libres de cada quien. A quien va ganando le cuesta más.</p>
        <div class="fila"><label class="corto">Porcentaje<input name="pct" type="number" value="10" min="1" max="50"></label></div><button class="btn peligro">Cobrar impuesto</button></form>`;
    const enviar = (id, fn, ok) => $(id).onsubmit = async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (await intenta(() => fn(f), ok)) recargar(); };
    enviar('#f-ajuste', (f) => api.ajustarPuntos(f.perfil, Number(f.puntos), f.tipo, f.nota), 'Puntos aplicados');
    enviar('#f-lluvia', (f) => api.bonoGlobal(Number(f.puntos), f.nota), '¡Ya llovió!');
    $('#f-sat').onsubmit = async (e) => {
      e.preventDefault(); const pct = Number(new FormData(e.target).get('pct'));
      if (await confirmar(`<h3>¿Cobrar ${pct}% a todos?</h3><p>Habrá quejas. Pocas, pero las habrá.</p>`, 'Cobrar') && await intenta(() => api.cobrarSat(pct), 'El SAT ya cobró')) recargar();
    };
  }

  if (tab === 'fotos') {
    panel.innerHTML = `
      <div class="forma"><h3>${icono('ojo')} Los monitos de la familia</h3>
        <p class="nota">Sube el monito con la cara de cada quien. Si tiene fondo de un solo color (rojo, blanco…), se quita solo y el monito queda bailando en su cartera, la mesa de honor y el resumen. También acepta una foto normal: se recorta en círculo.</p></div>
      <ul class="fotos">${perfiles.filter((p) => p.rol !== 'pantalla').map((p) => `
        <li>${retrato(p)}<b>${h(nombreDe(p))}</b>
          <label class="boton">${icono('mas')} ${p.foto_url ? 'Cambiar' : 'Subir monito'}<input type="file" accept="image/*" class="sr" data-foto="${p.id}"></label>
          ${p.foto_url ? `<button class="mini-x" data-quitar="${p.id}" aria-label="Quitar la foto de ${h(nombreDe(p))}">${icono('basura')}</button>` : ''}</li>`).join('')}</ul>`;
    $$('[data-foto]').forEach((inp) => inp.onchange = async () => {
      const archivo = inp.files[0]; if (!archivo) return;
      const blob = await achicarFoto(archivo).catch(() => null);
      if (!blob) { toast('No se pudo leer esa imagen. Prueba con una JPG o PNG.', 'error'); return; }
      if (await intenta(() => api.subirFoto(inp.dataset.foto, blob), 'Listo, ya está en la mesa')) recargar();
    });
    $$('[data-quitar]').forEach((b) => b.onclick = async () => {
      if (await confirmar('<h3>¿Quitar esta foto?</h3><p>Se mostrarán sus iniciales en su lugar.</p>', 'Quitar') && await intenta(() => api.quitarFoto(b.dataset.quitar), 'Foto quitada')) recargar();
    });
  }

  if (tab === 'libro') {
    const movs = await api.todosMovimientos();
    panel.innerHTML = `
      <div class="fila fin"><button class="btn sec" id="csv">${icono('descarga')} Bajar en CSV</button></div>
      <ul class="movs">${movs.map((m) => `
        <li class="${m.anulado ? 'anulado' : ''}">
        <div><b>${h(nombreDe(m.perfiles))} · ${h(m.nota || m.tipo)}</b><small>#${m.id} · ${m.tipo} · ${hace(m.creado_en)}${m.anulado ? ` · anulado: ${h(m.motivo_anulacion || '')}` : ''}</small></div>
        <span class="monto ${m.puntos > 0 ? 'mas' : 'menos'}">${m.puntos > 0 ? '+' : '−'}${Math.abs(m.puntos)}</span>
        ${m.anulado ? '' : `<button class="mini-x" data-anular="${m.id}" aria-label="Anular movimiento ${m.id}">${icono('cerrar')}</button>`}</li>`).join('')}</ul>`;
    $$('[data-anular]').forEach((b) => b.onclick = async () => {
      const motivo = prompt('¿Por qué lo anulas?'); if (!motivo) return;
      if (await intenta(() => api.anularMovimiento(Number(b.dataset.anular), motivo), 'Movimiento anulado')) recargar();
    });
    $('#csv').onclick = () => {
      const filas = [['id', 'fecha', 'persona', 'tipo', 'puntos', 'nota', 'anulado'], ...movs.map((m) => [m.id, m.creado_en, m.perfiles?.nombre, m.tipo, m.puntos, m.nota, m.anulado])];
      const csv = '﻿' + filas.map((f) => f.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'libro-del-bolo.csv'; a.click();
    };
  }

  if (tab === 'qr') {
    const [juegos, regalos, invit] = await Promise.all([api.juegos(), api.regalos(), api.invitaciones().catch(() => [])]);
    const q = usarDemo ? 'demo' : '';
    const codigos = new Map(invit.map((i) => [i.perfil_id, i.codigo]));
    const items = [
      ...perfiles.map((p) => codigos.has(p.id)
        ? { t: nombreDe(p), s: 'Su invitación: elige emoji y PIN', url: `${BASE}?u=${p.usuario}&c=${codigos.get(p.id)}${q ? '&demo' : ''}` }
        : { t: nombreDe(p), s: 'Su cartera', url: `${BASE}?u=${p.usuario}${q ? '&demo' : ''}` }),
      ...juegos.map((j) => ({ t: j.nombre, s: 'Para el árbitro', url: `${BASE}?${q}#/arbitro/${j.id}` })),
      ...regalos.map((r) => ({ t: r.nombre, s: 'Pista y cómo va', url: `${BASE}?${q}#/regalo/${r.id}` })),
    ];
    panel.innerHTML = `
      <div class="forma no-print"><h3>QR y etiquetas NFC</h3>
        <p class="nota">Imprime la hoja y recorta. Dale a cada quien su invitación en la mano: la primera vez que la escanee elige su emoji y su PIN, y desde ahí el código de la invitación ya no sirve. Para NFC: instala <b>NFC Tools</b> (gratis), elige “Escribir” → “URL” y pega el link de cada quien. Jala en iPhone y Android. Si no compras etiquetas, con el QR basta.</p>
        <button class="btn" onclick="print()">${icono('imprimir')} Imprimir hoja</button></div>
      <div class="qr-hoja">${items.map((x, i) => `<div class="qr-carta"><img id="qr${i}" alt="QR de ${h(x.t)}"><b>${h(x.t)}</b><small>${h(x.s)}</small><button class="copiar" data-url="${h(x.url)}">${icono('copiar')} Copiar link</button></div>`).join('')}</div>`;
    $$('.copiar').forEach((b) => b.onclick = () => { navigator.clipboard?.writeText(b.dataset.url); toast('Link copiado', 'ok'); });
    try {
      if (!window.QRCode) await cargarScript('vendor/qrcode.min.js');
      await Promise.all(items.map(async (x, i) => { $(`#qr${i}`).src = await window.QRCode.toDataURL(x.url, { margin: 1, width: 220, color: { dark: '#0B2E23', light: '#ffffff' } }); }));
    } catch { toast('No se pudieron hacer los QR', 'error'); }
  }

  if (tab === 'evento') {
    const aj = await api.ajustes();
    panel.innerHTML = `
      <div class="forma"><h3>El resumen de la noche</h3><p class="nota">Al revelarlo, la pantalla y todos los celulares verán la estrella de la noche, el más espléndido, el más ahorrador y los puntos de cada quien.</p>
        <div class="fila"><button class="btn ${aj.revelado ? 'sec' : ''}" id="revelar">${aj.revelado ? 'Volver a ocultarlo' : 'Revelar el resumen'}</button>
        <a class="btn sec" href="#/wrapped">Verlo antes</a></div></div>
      <div class="forma"><h3>La pantalla</h3><p class="nota">En la tele o la laptop, entra con el usuario <b>tele</b> o abre:</p><code>${h(BASE)}${SUF}#/tv</code></div>
      ${api.reiniciarDemo ? '<div class="forma"><h3>Demo</h3><button class="btn peligro" id="reset">Borrar todo y empezar la demo de nuevo</button></div>' : ''}`;
    $('#revelar').onclick = async () => { if (await intenta(() => api.revelar(!aj.revelado))) { if (!aj.revelado) { confeti(); sonido.campanas(); } recargar(); } };
    $('#reset') && ($('#reset').onclick = async () => { if (await confirmar('<h3>¿Empezar la demo de nuevo?</h3>', 'Sí, de nuevo')) { api.reiniciarDemo(); toast('Demo reiniciada'); recargar(); } });
  }
}

// ---------------------------------------------------------------- arranque
yo = await api.sesion();
if (yo) recordarFotos(await api.perfiles().catch(() => []));
if (yo && params.get('u') && params.get('u') !== yo.usuario) { await api.logout(); yo = null; } // QR de otra persona
if (yo && params.get('u')) history.replaceState(null, '', location.pathname + SUF + location.hash);
api.suscribir(alCambiar);
addEventListener('hashchange', router);
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__instalar = e; });
if (usarDemo) document.body.classList.add('demo');
router();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
