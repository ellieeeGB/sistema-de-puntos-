// Configuración pública de la app.
// La URL y la anon key de Supabase son PÚBLICAS por diseño (viajan al navegador de todos);
// la seguridad real está en RLS y en las funciones de la base de datos.
// NUNCA pongas aquí la service_role / sb_secret.
// Para abrir la demo sin tocar la base real, agrega ?demo al link.
window.CONFIG = {
  SUPABASE_URL: 'https://bgkdphxvzcncmxikelhk.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJna2RwaHh2emNuY214aWtlbGhrIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3NDc4MjcsImV4cCI6MjExMjMyMzgyN30.zHoih7I3ESGhIfkQgRPoQ7UJYx46WByy-G5lmM65GBY',
  EMAIL_DOMINIO: 'navidad.example.com',
};
