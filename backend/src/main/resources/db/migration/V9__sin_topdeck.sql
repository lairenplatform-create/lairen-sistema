-- =====================================================================
-- V9: el torneo deja de depender de TopDeck (S1).
-- Solo se sacan las columnas de TopDeck. Las fechas, resultados, partidos, premios, semanas
-- y jugadores que ya están cargados se quedan: el Torneo Entretienda sigue en pie.
-- =====================================================================

-- Fecha: el TID del torneo en TopDeck y la hora de la última sincronización
ALTER TABLE fecha DROP CONSTRAINT ck_fecha_tid_no_jugada;
ALTER TABLE fecha DROP COLUMN tid;
ALTER TABLE fecha DROP COLUMN ultima_sincronizacion;

-- Jugador: el ID de TopDeck (en S3 se vincula a su cuenta de usuario)
ALTER TABLE jugador DROP COLUMN topdeck_id;
