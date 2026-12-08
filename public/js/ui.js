// Iconos SVG (trazo de 2px, currentColor) y el papel picado.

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
  `<svg class="ico ${clase}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nombre] || ''}</svg>`;

// Colores de la casa: rosa mexicano, cempasúchil, añil, verde limón, naranja, morado, chile, turquesa
export const COLORES = ['#E5197E', '#FFB81C', '#2846A8', '#7BC043', '#FF6B1A', '#7A3DB8', '#D7262E', '#12A3A3'];
export const colorDe = (id) => COLORES[Math.abs([...String(id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7)) % COLORES.length];

// ---- Papel picado: cada banderita es un SVG con recortes de verdad (máscara)
const recortes = [
  // flor
  (c) => `<circle cx="30" cy="38" r="7"/>${[0, 60, 120, 180, 240, 300].map((a) => {
    const r = (a * Math.PI) / 180; return `<ellipse cx="${30 + Math.cos(r) * 14}" cy="${38 + Math.sin(r) * 14}" rx="4.5" ry="2.6" transform="rotate(${a} ${30 + Math.cos(r) * 14} ${38 + Math.sin(r) * 14})"/>`;
  }).join('')}<circle cx="10" cy="62" r="2.5"/><circle cx="50" cy="62" r="2.5"/><circle cx="10" cy="18" r="2.5"/><circle cx="50" cy="18" r="2.5"/>`,
  // estrella navideña
  () => `<path d="M30 20l4 11 11 1-8.5 7 3 11L30 44l-9.5 6 3-11-8.5-7 11-1z"/><path d="M8 58l4-4 4 4-4 4zM44 58l4-4 4 4-4 4zM26 60l4-4 4 4-4 4z"/>`,
  // corazón con rombos
  () => `<path d="M30 52S14 42 14 31a8 8 0 0 1 16-2 8 8 0 0 1 16 2c0 11-16 21-16 21z"/><path d="M6 18l3-3 3 3-3 3zM48 18l3-3 3 3-3 3zM27 18l3-3 3 3-3 3z"/>`,
  // pino
  () => `<path d="M30 16l12 16h-6l9 12h-8l7 9H16l7-9h-8l9-12h-6z"/><circle cx="9" cy="24" r="2.5"/><circle cx="51" cy="24" r="2.5"/>`,
];
export function papelPicado(n = 9, colores = COLORES) {
  const zig = Array.from({ length: 11 }, (_, i) => `${60 - i * 6},${i % 2 ? 70 : 64}`).join(' ');
  return `<div class="papel-picado" aria-hidden="true"><div class="hilo"></div>${Array.from({ length: n }, (_, i) => {
    const c = colores[i % colores.length], id = `pp${i}`;
    return `<svg class="bandera" style="--i:${i}" viewBox="0 0 60 72"><defs><mask id="${id}"><rect width="60" height="72" fill="#fff"/><g fill="#000">${recortes[i % recortes.length]()}</g></mask></defs>
      <polygon points="0,4 60,4 60,64 ${zig} 0,64" fill="${c}" mask="url(#${id})"/><rect y="2" width="60" height="6" fill="${c}" style="filter:brightness(.8)"/></svg>`;
  }).join('')}</div>`;
}
