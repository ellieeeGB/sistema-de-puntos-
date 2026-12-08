// Crea (o actualiza) las cuentas de la familia en Supabase.
// Se corre UNA vez desde TU computadora, nunca en Cloudflare:
//
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=eyJ... node scripts/crear-familia.mjs
//
// Lee scripts/familia.json (copia familia.ejemplo.json y edítalo).
// Ese archivo tiene PINs: está en .gitignore, no lo subas.
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, EMAIL_DOMINIO = 'navidad.example.com' } = process.env;
if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (Supabase > Project Settings > API).');
  process.exit(1);
}
const familia = JSON.parse(readFileSync(new URL('./familia.json', import.meta.url)));
const sb = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

// Trae todos los usuarios existentes para no duplicar
const existentes = new Map();
for (let page = 1; ; page++) {
  const { data, error } = await sb.auth.admin.listUsers({ page, perPage: 200 });
  if (error) throw error;
  data.users.forEach((u) => existentes.set(u.email, u.id));
  if (data.users.length < 200) break;
}

for (const p of familia) {
  if (!/^\d{4}$/.test(String(p.pin))) { console.error(`✗ ${p.usuario}: el PIN debe ser de 4 dígitos`); continue; }
  const email = `${p.usuario}@${EMAIL_DOMINIO}`;
  const password = `navidad-${p.pin}`;
  let id = existentes.get(email);
  if (id) {
    const { error } = await sb.auth.admin.updateUserById(id, { password });
    if (error) { console.error(`✗ ${p.usuario}:`, error.message); continue; }
  } else {
    const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true });
    if (error) { console.error(`✗ ${p.usuario}:`, error.message); continue; }
    id = data.user.id;
  }
  const { error } = await sb.from('perfiles').upsert({
    id, usuario: p.usuario, nombre: p.nombre, apodo: p.apodo || null, emoji: p.emoji || '🎅',
    rol: p.rol || 'jugador', participa: p.rol !== 'pantalla',
  });
  console.log(error ? `✗ ${p.usuario}: ${error.message}` : `✓ ${p.emoji || '🎅'} ${p.nombre} (${p.usuario}) · ${p.rol || 'jugador'}`);
}
console.log('\nListo. Genera los QR desde Panel admin → QR / NFC.');
