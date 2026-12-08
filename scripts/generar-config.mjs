// Opcional: si defines SUPABASE_URL y SUPABASE_ANON_KEY como variables de entorno al construir,
// este script reescribe public/config.js con ellas. Si no hay variables, deja el config.js del repo tal cual.
// Solo usa la ANON key (pública por diseño). Si ves la service_role aquí, detente.
import { writeFileSync } from 'node:fs';

const { EMAIL_DOMINIO = 'navidad.example.com' } = process.env;
const SUPABASE_ANON_KEY = (process.env.SUPABASE_ANON_KEY || '').trim();
let SUPABASE_URL = (process.env.SUPABASE_URL || '').trim();
try { if (SUPABASE_URL) SUPABASE_URL = new URL(SUPABASE_URL).origin; }   // sin /rest/v1/ ni diagonal final
catch { console.error(`⛔ SUPABASE_URL no se ve bien: "${SUPABASE_URL}". Debe ser como https://abcdefgh.supabase.co`); process.exit(1); }

if (!SUPABASE_URL && !SUPABASE_ANON_KEY) {
  console.log('ℹ️  Sin variables de entorno: se usa public/config.js tal como está en el repo.');
  process.exit(0);
}

if (SUPABASE_ANON_KEY) {
  const rol = JSON.parse(Buffer.from(SUPABASE_ANON_KEY.split('.')[1] || 'e30', 'base64url').toString() || '{}').role;
  if (rol === 'service_role' || SUPABASE_ANON_KEY.startsWith('sb_secret_')) {
    console.error('⛔ Pusiste la service_role key en SUPABASE_ANON_KEY. Usa la anon key.');
    process.exit(1);
  }
}

writeFileSync('public/config.js', `// Generado automáticamente en el despliegue. No editar.
window.CONFIG = ${JSON.stringify({ SUPABASE_URL, SUPABASE_ANON_KEY, EMAIL_DOMINIO }, null, 2)};
`);
console.log(SUPABASE_URL ? `✅ config.js apuntando a ${SUPABASE_URL}` : '⚠️  Sin SUPABASE_URL: la app quedará en MODO DEMO');
