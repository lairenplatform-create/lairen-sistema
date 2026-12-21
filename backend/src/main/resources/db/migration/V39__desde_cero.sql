-- Todo arranca desde 0: se borra todo lo jugado (eventos con inscripciones, mesas, resultados, premios, sanciones y
-- jueces; ligas con ajustes y tablas finales; Entretiendas; pases). Quedan las cuentas, las tiendas, sus equipos y
-- las temporadas. CASCADE vacía también las tablas que apuntan a estas.
TRUNCATE evento, liga, entretienda, pase_nacional CASCADE;

-- Los jugadores sin cuenta los había cargado la tienda para un evento: ya no jugaron nada.
DELETE FROM jugador j
WHERE NOT EXISTS (SELECT 1 FROM usuario u WHERE u.jugador_id = j.id)
  AND NOT EXISTS (SELECT 1 FROM jugador k WHERE k.unido_a_id = j.id);
