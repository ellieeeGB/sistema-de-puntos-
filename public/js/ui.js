// Iconos SVG (trazo fino, currentColor), retratos con foto y numeritos.

const P = {
  cartera: '<path d="M3 7a2 2 0 0 1 2-2h12v4"/><path d="M3 7v11a2 2 0 0 0 2 2h14V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3" fill="currentColor" stroke="none"/>',
  podio: '<path d="M9 21V8h6v13M3 21v-8h6M15 21v-5h6v5M2 21h20"/><path d="m12 2 .9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2L9.1 4.1l2-.3z"/>',
  martillo: '<path d="m14 13-7.5 7.5a2.1 2.1 0 0 1-3-3L11 10"/><path d="m16 16 5-5M8 8l5-5M9.5 6.5l8 8M20 9.5l-5.5-5.5"/>',
  mas: '<circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/>',
  salir: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  silbato: '<circle cx="9" cy="14" r="5.5"/><path d="M12.5 9.5 21 7v4.5l-6.2 1.6"/><circle cx="9" cy="14" r="1.5" fill="currentColor" stroke="none"/>',
  recibo: '<path d="M5 3v18l2.3-1.5L9.7 21l2.3-1.5 2.3 1.5 2.4-1.5L19 21V3l-2.3 1.5L14.3 3 12 4.5 9.7 3 7.3 4.5z"/><path d="M9 9h6M9 13h6"/>',
  regalo: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M5 12v9h14v-9M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>',
  tele: '<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M8 22h8M7 2l5 4 5-4"/>',
  panel: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  cerrar: '<path d="M18 6 6 18M6 6l12 12"/>',
  imprimir: '<path d="M6 9V3h12v6M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v7H6z"/>',
  instalar: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M12 7v7M9 11l3 3 3-3M10 18h4"/>',
  estrella: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z"/>',
  candado: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  flecha: '<path d="m9 6 6 6-6 6"/>',
  descarga: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
  basura: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  ojo: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  oculto: '<path d="M3 3l18 18M10.6 5.1A10.5 10.5 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.7 8.5 2 12 2 12s3.6 7 10 7c1.6 0 3-.4 4.3-1"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  reloj: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  copiar: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
  lluvia: '<path d="M7 15a5 5 0 1 1 1-9.9A6 6 0 0 1 19 9a4 4 0 0 1-1 7.9"/><path d="M9 19l-1 2M13 18l-1 3M17 19l-1 2"/>',
  ajuste: '<path d="M12 5v14M5 12h14"/>',
};

export const icono = (nombre, clase = '') =>
  `<svg class="ico ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nombre] || ''}</svg>`;

// ---- Retratos: la foto real de cada quien, enmarcada como esfera del árbol.
// Si todavía no hay foto, se ven sus iniciales en dorado.
const fotos = new Map(), emojis = new Map();
export function recordarFotos(lista = []) {
  for (const p of lista) {
    const url = p.foto_url || null;
    const emo = p.registrado === false ? null : (p.emoji || null);   // el emoji que cada quien eligió
    [p.id, p.perfil_id, p.usuario, p.apodo, p.nombre].forEach((k) => { if (k) { fotos.set(k, url); emojis.set(k, emo); } });
  }
}
const deMapa = (m, p) => [p.id, p.perfil_id, p.usuario, p.apodo, p.nombre].map((k) => k && m.get(k)).find(Boolean) || null;
export const emojiDe = (p) => (p ? deMapa(emojis, p) : null);
export const tieneFoto = (p) => !!(p && (p.foto_url || deMapa(fotos, p)));
const fotoDe = (p) => p.foto_url || fotos.get(p.id) || fotos.get(p.perfil_id) || fotos.get(p.usuario) || fotos.get(p.apodo) || fotos.get(p.nombre);
export const iniciales = (s) => String(s || '?').replace(/^(t[ií]a|t[ií]o|prima|primo|do[nñ]a?|abuelit[oa])\s+/i, '')
  .split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 2).toUpperCase() || '?';
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Un "monito" es un PNG con fondo transparente (el admin lo sube y la app le quita el fondo).
// Las fotos normales se guardan como JPG cuadrado.
export const esMonito = (p) => { const u = fotoDe(p) || ''; return u.startsWith('data:image/png') || /\.png(\?|$)/i.test(u); };

// El monito de cuerpo completo, bailando. Si la persona no tiene monito, devuelve ''.
export function monito(p, clase = '') {
  if (!esMonito(p)) return '';
  const retraso = (String(p.id || p.perfil_id || p.usuario || '').length * 0.37) % 2;
  return `<span class="monito ${clase}" style="--d:-${retraso.toFixed(2)}s"><img src="${esc(fotoDe(p))}" alt="${esc(p.apodo || p.nombre || '')}" decoding="async"></span>`;
}

export function retrato(p, clase = '') {
  const url = fotoDe(p);
  return url
    ? `<span class="retrato ${esMonito(p) ? 'mon' : ''} ${clase}"><img src="${esc(url)}" alt="" loading="lazy" decoding="async"></span>`
    : emojiDe(p)
      ? `<span class="retrato sin emo ${clase}" aria-hidden="true">${esc(emojiDe(p))}</span>`
      : `<span class="retrato sin ${clase}" aria-hidden="true">${esc(iniciales(p.apodo || p.nombre))}</span>`;
}

// Números romanos para los lugares de la mesa de honor
export const romano = (n) => [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]
  .reduce((acc, [v, r]) => { while (n >= v) { acc += r; n -= v; } return acc; }, '');
const ORD = ['', 'Primer', 'Segundo', 'Tercer', 'Cuarto', 'Quinto', 'Sexto', 'Séptimo', 'Octavo', 'Noveno', 'Décimo'];
export const ordinal = (n) => ORD[n] || `${n}.º`;
