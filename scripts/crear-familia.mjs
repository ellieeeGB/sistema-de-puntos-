// Crea (o actualiza) las cuentas de la familia en Supabase.
// Se corre UNA vez desde TU computadora, nunca en Cloudflare:
//
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=eyJ... node scripts/crear-familia.mjs
//
// Lee scripts/familia.json (copia familia.ejemplo.json y edítalo).
// Ese archivo tiene PINs: está en .gitignore, no lo subas.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_SERVICE_ROLE_KEY, EMAIL_DOMINIO = 'navidad.example.com' } = process.env;
// Acepta la URL aunque venga con /rest/v1/, una diagonal al final o espacios: solo usa https://xxxx.supabase.co
let SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
try { if (SUPABASE_URL) SUPABASE_URL = new URL(SUPABASE_URL).origin; }
catch { console.error(`La Project URL no se ve bien: "${SUPABASE_URL}". Debe ser como https://abcdefgh.supabase.co`); process.exit(1); }
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (Supabase > Project Settings > API).');
  process.exit(1);
}
const familia = JSON.parse(readFileSync(new URL('./familia.json', import.meta.url)));
// ¿Pegaron la llave pública por error? La anon/publishable no puede crear cuentas.
const llave = SUPABASE_SERVICE_ROLE_KEY.trim();
let rolLlave = '';
try { rolLlave = JSON.parse(Buffer.from(llave.split('.')[1] || '', 'base64url').toString() || '{}').role || ''; } catch {}
if (rolLlave === 'anon' || llave.startsWith('sb_publishable_')) {
  console.error('⛔ Esa es la llave pública (anon / publishable). Aquí va la SECRETA:');
  console.error('   Supabase > Project Settings > API Keys > "service_role" (botón Reveal), o la que empieza con sb_secret_.');
  process.exit(1);
}
console.log(`Conectando a ${SUPABASE_URL}…`);
console.log(`Lista (scripts/familia.json): ${familia.map((p) => p.nombre).join(', ')}\n`);
const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY.trim(), { auth: { persistSession: false } });

// Trae todos los usuarios existentes para no duplicar
const existentes = new Map();
for (let page = 1; ; page++) {
  const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  data.users.forEach((u) => existentes.set(u.email, u.id));
  if (data.users.length < 200) break;
}

// Perfiles que ya existen en la base (si falla aquí, faltan permisos: supabase/05_permisos.sql)
const { data: filas, error: ePerf } = await sb.from('perfiles').select('id');
if (ePerf) {
  console.error(`⛔ ${ePerf.message}`);
  console.error('   Corre supabase/05_permisos.sql en Supabase > SQL Editor y vuelve a intentar.');
  process.exit(1);
}
const conPerfil = new Set(filas.map((f) => f.id));

// Cuentas que quedaron a medias (sin perfil) y que ya no están en familia.json: se borran
const enLista = new Set(familia.map((p) => `${p.usuario}@${EMAIL_DOMINIO}`));
for (const [email, id] of existentes) {
  if (!email?.endsWith(`@${EMAIL_DOMINIO}`) || enLista.has(email) || conPerfil.has(id)) continue;
  const { error } = await sb.auth.admin.deleteUser(id);
  console.log(error ? `✗ no pude borrar ${email}: ${error.message}` : `🧹 borré la cuenta sobrante ${email.split('@')[0]}`);
  if (!error) existentes.delete(email);
}

const SITIO = (process.env.SITIO_URL || '').replace(/\/$/, '');
// Código de invitación: 6 caracteres fáciles de leer (sin 0/O ni 1/l/I)
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
const nuevoCodigo = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => ABC[b % ABC.length]).join('');
const invitaciones = [];

for (const p of familia) {
  if (!/^[a-z0-9_-]{2,30}$/.test(p.usuario || '')) { console.error(`✗ "${p.usuario}": el usuario va en minúsculas, sin espacios ni acentos`); continue; }
  if (p.pin != null && !/^\d{4}$/.test(String(p.pin))) { console.error(`✗ ${p.usuario}: el PIN debe ser de 4 dígitos`); continue; }
  const email = `${p.usuario}@${EMAIL_DOMINIO}`;
  let id = existentes.get(email);
  const nuevo = !id || !conPerfil.has(id);   // sin perfil = quedó a medias: se trata como nueva
  // Con "pin": esa persona entra con ese PIN (la tele, o si alguien olvidó el suyo).
  // Sin "pin": si es nueva, recibe un código de invitación y ella elige su PIN y su emoji.
  const codigo = p.pin == null && nuevo ? nuevoCodigo() : null;
  const password = p.pin != null ? `navidad-${p.pin}` : codigo ? `navidad-${codigo}` : null;
  if (!id) {
    const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) { console.error(`✗ ${p.usuario}:`, error.message); continue; }
    id = data.user.id;
  } else if (password) {
    const { error } = await sb.auth.admin.updateUserById(id, { password });
    if (error) { console.error(`✗ ${p.usuario}:`, error.message); continue; }
  }
  const fila = { id, usuario: p.usuario, nombre: p.nombre, apodo: p.apodo || null, rol: p.rol || 'jugador', participa: p.rol !== 'pantalla' };
  if (p.emoji) fila.emoji = p.emoji;                 // si no lo pones, lo elige cada quien
  if (nuevo) fila.registrado = p.pin != null;        // con PIN puesto, ya no pasa por la invitación
  const { error } = await sb.from('perfiles').upsert(fila);
  if (error) { console.error(`✗ ${p.usuario}: ${error.message}`); continue; }
  if (codigo) {
    const { error: e2 } = await sb.from('invitaciones').upsert({ perfil_id: id, codigo });
    if (e2) { console.error(`✗ ${p.usuario}: ${e2.message} (¿ya corriste supabase/04_registro.sql?)`); continue; }
    invitaciones.push(`  ${p.nombre}: ${SITIO || ''}/?u=${p.usuario}&c=${codigo}`);
  }
  const estado = codigo ? 'invitación lista' : p.pin != null ? 'entra con el PIN que pusiste' : 'sin cambios en su PIN';
  console.log(`✓ ${p.nombre} (${p.usuario}) · ${p.rol || 'jugador'} · ${estado}`);
}
if (invitaciones.length) console.log(`\nLinks de invitación (también salen dentro de los QR del panel admin):\n${invitaciones.join('\n')}`);
console.log('\nListo. Imprime los QR desde Panel admin → QR y NFC: cada quien escanea el suyo, elige su emoji y pone su PIN.');
