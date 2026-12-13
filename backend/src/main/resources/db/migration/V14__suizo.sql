-- =====================================================================
-- V14: rondas de la fecha (S6).
--   - fecha.rondas_suizas: cuántas rondas suizas (se propone al empezar, el juez la ajusta).
--   - fecha.top_cut: corte que eligió la tienda al crearla (null = sin top).
--   - fecha.corte: el corte que se jugó (puede ser menor si quedaron menos jugadores).
--   - inscripcion.drop_en_ronda: dejó de jugar después de esa ronda (no se empareja más).
--   - emparejamiento: la ronda armada que el juez revisa antes de publicarla (borrador). Al
--     publicarla pasa a partido; mientras tanto no se ve en ningún lado público.
-- =====================================================================

ALTER TABLE fecha ADD COLUMN rondas_suizas INTEGER CONSTRAINT ck_fecha_rondas CHECK (rondas_suizas IS NULL OR rondas_suizas BETWEEN 1 AND 15);
ALTER TABLE fecha ADD COLUMN top_cut INTEGER CONSTRAINT ck_fecha_top_cut CHECK (top_cut IS NULL OR top_cut IN (4, 8, 16, 32));
ALTER TABLE fecha ADD COLUMN corte INTEGER CONSTRAINT ck_fecha_corte CHECK (corte IS NULL OR corte IN (2, 4, 8, 16, 32));

ALTER TABLE inscripcion ADD COLUMN drop_en_ronda INTEGER CONSTRAINT ck_inscripcion_drop CHECK (drop_en_ronda IS NULL OR drop_en_ronda >= 0);

CREATE TABLE emparejamiento (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fecha_id       BIGINT      NOT NULL REFERENCES fecha (id) ON DELETE CASCADE,
    ronda          INTEGER     NOT NULL CHECK (ronda > 0),
    etiqueta_ronda VARCHAR(30) NOT NULL,
    mesa           INTEGER,
    jugador_a_id   BIGINT      NOT NULL REFERENCES jugador (id),
    jugador_b_id   BIGINT      REFERENCES jugador (id),
    CONSTRAINT ck_emparejamiento_rivales CHECK (jugador_b_id IS NULL OR jugador_b_id <> jugador_a_id)
);

CREATE INDEX ix_emparejamiento_fecha ON emparejamiento (fecha_id);
