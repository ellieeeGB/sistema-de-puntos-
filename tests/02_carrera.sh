#!/usr/bin/env bash
# Prueba de condiciones de carrera: 6 pujas simultáneas.
# Lupe tiene 5 disponibles; la Abuela tiene 8 (8 pts de premio).
# Escenario A: Abuela puja 8 en DOS regalos al mismo tiempo → solo una debe pasar.
# Escenario B: Abuela y Beto pujan el mismo monto al mismo regalo → solo una debe pasar.
P="psql -h /tmp -U postgres -d navidad -qtA"
$P -c "select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false); set role authenticated;
       select abrir_subasta(4); select estado_regalo(5,'disponible'); select abrir_subasta(5);
       select ajustar_puntos('00000000-0000-0000-0000-000000000003', 20, 'bono', 'para la prueba');" >/dev/null

puja() { $P -c "set role authenticated; select set_config('request.jwt.claim.sub','$1',false);
               select pg_sleep(0.3); select pujar($2,$3);" 2>&1 | grep -E 'ok|ERROR' ; }

echo "A) Abuela (8 pts) puja 8 en dos regalos a la vez:"
puja 00000000-0000-0000-0000-000000000004 2 8 & puja 00000000-0000-0000-0000-000000000004 4 8 & wait
echo "B) Abuela y Beto pujan 15 por el mismo regalo a la vez:"
puja 00000000-0000-0000-0000-000000000004 5 15 & puja 00000000-0000-0000-0000-000000000003 5 15 & wait
echo "Pujas guardadas:"; $P -c "select regalo_id, perfil_id, monto from pujas where regalo_id in (2,4,5) order by id"
