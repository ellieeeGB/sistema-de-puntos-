// Configuración pública. En Cloudflare Pages este archivo se REGENERA en cada
// despliegue con `npm run build` usando variables de entorno.
// Si SUPABASE_URL está vacío, la app arranca en MODO DEMO (datos en el navegador).
// La anon key es pública por diseño: la seguridad real está en RLS y en las funciones.
// NUNCA pongas aquí la service_role key.
window.CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  EMAIL_DOMINIO: 'navidad.example.com',
};
