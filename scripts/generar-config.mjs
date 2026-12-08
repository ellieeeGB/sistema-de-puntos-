// Cloudflare Pages ejecuta esto en cada despliegue ("Build command").
// Toma las variables de entorno y escribe public/config.js.
// Solo usa la ANON key (pública por diseño). Si ves la service_role aquí, detente.
import { writeFileSync } from 'node:fs';

const { SUPABASE_URL = '', SUPABASE_ANON_KEY = '', EMAIL_DOMINIO = 'navidad.example.com' } = process.env;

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
