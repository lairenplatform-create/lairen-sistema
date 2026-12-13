-- =====================================================================
-- V13: la tienda crea su fecha y los jugadores se anotan (S5).
--   - fecha.cupo: lugares de la fecha (obligatorio al crearla; las viejas y las no jugadas no tienen).
--   - inscripcion: quién se anotó, en orden. Los que pasan el cupo quedan en espera y suben solos
--     (el primero) cuando se libera un lugar. "presente" lo marca la tienda antes de empezar.
--     usuario_id: la cuenta que se anotó sola; agregada_por_id: la tienda o el juez que lo agregó
--     (jugadores sin cuenta).
-- =====================================================================

ALTER TABLE fecha ADD COLUMN cupo INTEGER CONSTRAINT ck_fecha_cupo CHECK (cupo IS NULL OR cupo BETWEEN 2 AND 512);

CREATE TABLE inscripcion (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fecha_id         BIGINT      NOT NULL REFERENCES fecha (id) ON DELETE CASCADE,
    jugador_id       BIGINT      NOT NULL REFERENCES jugador (id),
    usuario_id       BIGINT      REFERENCES usuario (id) ON DELETE SET NULL,
    agregada_por_id  BIGINT      REFERENCES usuario (id) ON DELETE SET NULL,
    en_espera        BOOLEAN     NOT NULL DEFAULT FALSE,
    presente         BOOLEAN     NOT NULL DEFAULT FALSE,
    creada_en        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_inscripcion_fecha_jugador UNIQUE (fecha_id, jugador_id),
    CONSTRAINT ck_inscripcion_presente_espera CHECK (NOT (presente AND en_espera))
);

CREATE INDEX ix_inscripcion_fecha ON inscripcion (fecha_id, en_espera, creada_en, id);
CREATE INDEX ix_inscripcion_usuario ON inscripcion (usuario_id);
CREATE INDEX ix_inscripcion_jugador ON inscripcion (jugador_id);
