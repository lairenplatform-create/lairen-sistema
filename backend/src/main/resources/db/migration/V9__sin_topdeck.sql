-- =====================================================================
-- V9: el torneo deja de depender de TopDeck (S1).
-- Se arranca de cero: se borran todas las fechas cargadas desde TopDeck, con sus resultados,
-- partidos y premios, las semanas y los jugadores. Quedan las tiendas y los usuarios.
-- (Decidido con el usuario: no había datos importantes en ninguna base.)
-- =====================================================================

DELETE FROM partido;
DELETE FROM resultado_fecha;
DELETE FROM premio_fecha;
DELETE FROM fecha;
DELETE FROM semana;
DELETE FROM jugador;

-- Fecha: el TID del torneo en TopDeck y la hora de la última sincronización
ALTER TABLE fecha DROP CONSTRAINT ck_fecha_tid_no_jugada;
ALTER TABLE fecha DROP COLUMN tid;
ALTER TABLE fecha DROP COLUMN ultima_sincronizacion;

-- Jugador: el ID de TopDeck (en S3 se vincula a su cuenta de usuario)
ALTER TABLE jugador DROP COLUMN topdeck_id;
