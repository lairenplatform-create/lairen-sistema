-- =====================================================================
-- V15: la mesa en vivo y los reportes (S7).
--   - partido: vidas y games que llevan los jugadores desde el celular (arrancan en 20 y 0-0),
--     contador de turnos del tiempo adicional, y quién reportó o corrigió el resultado.
--   - fecha: el reloj de la ronda (lo larga el juez después de publicarla): 35 min de partida y
--     después tiempo adicional de 10 min o 6 turnos.
-- =====================================================================

ALTER TABLE partido ADD COLUMN vidas_a      INTEGER NOT NULL DEFAULT 20;
ALTER TABLE partido ADD COLUMN vidas_b      INTEGER NOT NULL DEFAULT 20;
ALTER TABLE partido ADD COLUMN marcador_a   INTEGER NOT NULL DEFAULT 0 CHECK (marcador_a BETWEEN 0 AND 3);
ALTER TABLE partido ADD COLUMN marcador_b   INTEGER NOT NULL DEFAULT 0 CHECK (marcador_b BETWEEN 0 AND 3);
ALTER TABLE partido ADD COLUMN turno_adicional INTEGER CHECK (turno_adicional BETWEEN 0 AND 6);
ALTER TABLE partido ADD COLUMN reportado_por_id BIGINT REFERENCES usuario (id) ON DELETE SET NULL;
ALTER TABLE partido ADD COLUMN reportado_en  TIMESTAMPTZ;

ALTER TABLE fecha ADD COLUMN reloj_ronda  INTEGER;
ALTER TABLE fecha ADD COLUMN reloj_inicio TIMESTAMPTZ;
