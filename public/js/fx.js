// Efectos: nieve, confeti, sonidos (WebAudio, sin archivos), vibración y conteos animados.

const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function nieve(canvas) {
  if (reducido) return;
  const ctx = canvas.getContext('2d');
  let w, h, copos;
  const ajustar = () => {
    w = canvas.width = innerWidth * devicePixelRatio;
    h = canvas.height = innerHeight * devicePixelRatio;
    copos = Array.from({ length: Math.min(90, innerWidth / 8) }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: (Math.random() * 2 + 0.6) * devicePixelRatio,
      v: Math.random() * 0.5 + 0.25, o: Math.random() * Math.PI * 2,
    }));
  };
  ajustar(); addEventListener('resize', ajustar);
  (function cuadro() {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (const c of copos) {
      c.y += c.v * devicePixelRatio; c.o += 0.01; c.x += Math.sin(c.o) * 0.3 * devicePixelRatio;
      if (c.y > h) { c.y = -5; c.x = Math.random() * w; }
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
    }
    requestAnimationFrame(cuadro);
  })();
}

export function confeti(cantidad = 120) {
  if (reducido) return;
  const cv = document.createElement('canvas');
  cv.className = 'confeti';
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  const W = (cv.width = innerWidth), H = (cv.height = innerHeight);
  const colores = ['#E7C873', '#F3D98B', '#B8892F', '#FFFFFF', '#8E2433'];
  const ps = Array.from({ length: cantidad }, () => ({
    x: W / 2 + (Math.random() - 0.5) * 80, y: H * 0.35, vx: (Math.random() - 0.5) * 14, vy: Math.random() * -14 - 4,
    r: Math.random() * 6 + 4, c: colores[(Math.random() * colores.length) | 0], a: Math.random() * 6, va: (Math.random() - 0.5) * 0.4,
  }));
  let t = 0;
  (function cuadro() {
    ctx.clearRect(0, 0, W, H);
    for (const p of ps) {
      p.vy += 0.35; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c;
      ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore();
    }
    if (++t < 180) requestAnimationFrame(cuadro); else cv.remove();
  })();
}

let audio;
function tono(freq, dur, tipo = 'sine', cuando = 0, vol = 0.15) {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.type = tipo; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audio.currentTime + cuando);
    g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + cuando + dur);
    o.connect(g).connect(audio.destination);
    o.start(audio.currentTime + cuando); o.stop(audio.currentTime + cuando + dur);
  } catch { /* sin audio */ }
}
export const sonido = {
  moneda() { tono(988, 0.08, 'square', 0, 0.08); tono(1319, 0.25, 'square', 0.08, 0.08); },
  puja() { tono(660, 0.12, 'triangle'); },
  superado() { tono(330, 0.15, 'sawtooth', 0, 0.08); tono(220, 0.3, 'sawtooth', 0.15, 0.08); },
  martillo() { tono(120, 0.25, 'square', 0, 0.2); tono(90, 0.4, 'square', 0.25, 0.2); },
  campanas() { [784, 988, 1175, 1568].forEach((f, i) => tono(f, 0.5, 'sine', i * 0.12, 0.12)); },
  tic() { tono(1800, 0.03, 'square', 0, 0.04); },
};

export const vibrar = (p = 30) => navigator.vibrate?.(p);

export function contar(el, hasta, ms = 900) {
  const desde = Number(el.dataset.valor || 0);
  el.dataset.valor = hasta;
  if (reducido || desde === hasta) { el.textContent = hasta.toLocaleString('es-MX'); return; }
  const t0 = performance.now();
  (function paso(t) {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    el.textContent = Math.round(desde + (hasta - desde) * e).toLocaleString('es-MX');
    if (k < 1) requestAnimationFrame(paso);
  })(t0);
}

// Inclinación 3D de la tarjeta con el dedo o el giroscopio
export function inclinar(el) {
  if (reducido || !el) return;
  const aplicar = (x, y) => {
    el.style.setProperty('--rx', `${(-y * 12).toFixed(2)}deg`);
    el.style.setProperty('--ry', `${(x * 14).toFixed(2)}deg`);
    el.style.setProperty('--brillo', `${50 + x * 40}%`);
  };
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    aplicar((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
  });
  el.addEventListener('pointerleave', () => aplicar(0, 0));
  const giro = (e) => { if (e.gamma != null) aplicar(Math.max(-0.5, Math.min(0.5, e.gamma / 60)), Math.max(-0.5, Math.min(0.5, (e.beta - 45) / 60))); };
  addEventListener('deviceorientation', giro);
  return () => removeEventListener('deviceorientation', giro);
}

// Animación FLIP: cuando el ranking cambia de orden, las filas "viajan" a su nuevo lugar
export function flip(contenedor, render) {
  const antes = new Map([...contenedor.querySelectorAll('[data-k]')].map((n) => [n.dataset.k, n.getBoundingClientRect().top]));
  render();
  if (reducido) return;
  contenedor.querySelectorAll('[data-k]').forEach((n) => {
    const y0 = antes.get(n.dataset.k);
    if (y0 == null) return;
    const dy = y0 - n.getBoundingClientRect().top;
    if (!dy) return;
    n.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 650, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (dy > 0) n.animate([{ boxShadow: '0 0 0 2px #E7C873' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1400 });
  });
}
