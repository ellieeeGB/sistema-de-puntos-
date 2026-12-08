# Pruebas de seguridad (opcional)

Corren contra un Postgres 16 local que imita lo mínimo de Supabase (`auth.uid()`, roles `anon`/`authenticated`).

```bash
createdb navidad
psql -d navidad -f tests/00_simular_supabase.sql
psql -d navidad -f supabase/01_esquema.sql
psql -d navidad -f supabase/02_juegos_y_regalos.sql
psql -d navidad -f supabase/04_registro.sql
psql -d navidad -f supabase/05_permisos.sql
psql -d navidad -f tests/01_pruebas_seguridad.sql   # 20 intentos de trampa, todos deben ser rechazados
bash tests/02_carrera.sh                             # pujas simultáneas
```
