// Backend real: Supabase (Postgres + Auth + Realtime).
// Toda la lógica sensible vive en la base de datos (RLS + funciones RPC);
// aquí solo llamamos y traducimos errores.

const C = window.CONFIG;
const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, storageKey: 'banco-navideno-sesion' },
});

let perfilActual = null;

const ok = ({ data, error }) => {
  if (error) throw new Error(error.message?.replace(/^.*?ERROR:\s*/, '') || 'Algo falló');
  return data;
};
const rpc = (fn, args) => sb.rpc(fn, args).then(ok);
const emailDe = (usuario) => `${usuario}@${C.EMAIL_DOMINIO || 'navidad.example.com'}`;
const passDe = (pin) => `navidad-${pin}`; // Supabase exige 6+ caracteres; el PIN va dentro

export const api = {
  modo: 'supabase',

  directorio: () => rpc('directorio'),

  async login(usuario, pin) {
    ok(await sb.auth.signInWithPassword({ email: emailDe(usuario), password: passDe(pin) }).then((r) => {
      if (r.error) r.error.message = 'PIN incorrecto 🙈';
      return r;
    }));
    return this.sesion();
  },
  async logout() { await sb.auth.signOut(); perfilActual = null; },
  // Cada quien elige su PIN (cambia la contraseña de SU cuenta) y su emoji
  async registrar(pin, emoji) {
    if (!/^\d{4}$/.test(pin)) throw new Error('El PIN es de 4 números');
    ok(await sb.auth.updateUser({ password: passDe(pin) }));
    await rpc('terminar_registro', { p_emoji: emoji });
    perfilActual = null;
    return this.sesion();
  },
  // Solo el admin puede leerlas (RLS): son los códigos que van en los QR de invitación
  invitaciones: async () => ok(await sb.from('invitaciones').select('perfil_id, codigo')),
  async sesion() {
    const { data } = await sb.auth.getSession();
    if (!data.session) return null;
    if (perfilActual?.id === data.session.user.id) return perfilActual;
    perfilActual = ok(await sb.from('perfiles').select('*').eq('id', data.session.user.id).single());
    return perfilActual;
  },

  miSaldo: () => rpc('mi_saldo').then((d) => d[0]),
  ranking: () => rpc('ranking'),
  misMovimientos: async () =>
    ok(await sb.from('movimientos').select('*, juegos(nombre, emoji)').eq('perfil_id', perfilActual.id).order('creado_en', { ascending: false })),

  perfiles: async () => ok(await sb.from('perfiles').select('*').order('nombre')),
  juegos: async () => ok(await sb.from('juegos').select('*').order('orden')),
  regalos: async () => ok(await sb.from('regalos').select('*').order('orden')),
  pujas: async (regaloId) => {
    let q = sb.from('pujas').select('*').order('monto', { ascending: false }).order('creado_en');
    if (regaloId) q = q.eq('regalo_id', regaloId);
    return ok(await q.limit(200));
  },
  eventos: async (n = 20) => ok(await sb.from('eventos').select('*').order('creado_en', { ascending: false }).limit(n)),
  ajustes: async () => ok(await sb.from('ajustes').select('*').single()),

  registrarResultado: (juego, ids) => rpc('registrar_resultado', { p_juego_id: juego, p_posiciones: ids }),
  pujar: (regalo, monto) => rpc('pujar', { p_regalo_id: regalo, p_monto: monto }),
  cerrarSubasta: (regalo) => rpc('cerrar_subasta', { p_regalo_id: regalo }),

  // --- admin ---
  abrirSubasta: (regalo, segundos) => rpc('abrir_subasta', { p_regalo_id: regalo, p_segundos: segundos || null }),
  estadoRegalo: (regalo, estado) => rpc('estado_regalo', { p_regalo_id: regalo, p_estado: estado }),
  crearRegalo: async (r) => ok(await sb.from('regalos').insert(r)),
  borrarRegalo: async (id) => ok(await sb.from('regalos').delete().eq('id', id)),
  crearJuego: async (j) => ok(await sb.from('juegos').insert(j)),
  actualizarJuego: async (id, cambios) => ok(await sb.from('juegos').update(cambios).eq('id', id)),
  borrarJuego: async (id) => ok(await sb.from('juegos').delete().eq('id', id)),
  ajustarPuntos: (perfil, puntos, tipo, nota) => rpc('ajustar_puntos', { p_perfil: perfil, p_puntos: puntos, p_tipo: tipo, p_nota: nota }),
  bonoGlobal: (puntos, nota) => rpc('bono_global', { p_puntos: puntos, p_nota: nota }),
  cobrarSat: (pct) => rpc('cobrar_sat', { p_porcentaje: pct }),
  anularMovimiento: (id, motivo) => rpc('anular_movimiento', { p_id: id, p_motivo: motivo }),
  todosMovimientos: async () =>
    ok(await sb.from('movimientos').select('*, perfiles!movimientos_perfil_id_fkey(nombre, apodo, emoji, foto_url)').order('creado_en', { ascending: false }).limit(500)),
  saldosAdmin: () => rpc('saldos_admin'),
  // Sube la foto (ya achicada) al bucket "fotos" y la liga al perfil
  async subirFoto(perfilId, blob) {
    const png = blob.type === 'image/png';
    const ruta = `${perfilId}-${Date.now()}.${png ? 'png' : 'jpg'}`;
    ok(await sb.storage.from('fotos').upload(ruta, blob, { contentType: png ? 'image/png' : 'image/jpeg', cacheControl: '31536000' }));
    const url = sb.storage.from('fotos').getPublicUrl(ruta).data.publicUrl;
    ok(await sb.from('perfiles').update({ foto_url: url }).eq('id', perfilId));
    return url;
  },
  quitarFoto: async (perfilId) => ok(await sb.from('perfiles').update({ foto_url: null }).eq('id', perfilId)),
  revelar: (v) => rpc('revelar', { p_valor: v }),
  wrapped: () => rpc('wrapped'),

  // Tiempo real: avisa qué tabla cambió (Realtime respeta RLS)
  suscribir(cb) {
    const canal = sb.channel('navidad');
    ['pujas', 'regalos', 'eventos', 'juegos', 'movimientos', 'ajustes'].forEach((t) =>
      canal.on('postgres_changes', { event: '*', schema: 'public', table: t }, (p) => cb(t, p)));
    canal.subscribe();
    return () => sb.removeChannel(canal);
  },
};
