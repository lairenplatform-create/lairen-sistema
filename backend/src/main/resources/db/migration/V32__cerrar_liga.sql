-- B18: cerrar la liga. Las que dan pase dicen cuántos clasifican. Al cerrarla se guarda la tabla final (no cambia
-- aunque después se unan jugadores o se corrija un evento) y los primeros N quedan clasificados. No se reabre.
ALTER TABLE liga
    ADD COLUMN clasifican INTEGER CONSTRAINT ck_liga_clasifican CHECK (clasifican BETWEEN 1 AND 64),
    ADD COLUMN cerrada_en TIMESTAMPTZ;

CREATE TABLE posicion_liga (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    liga_id        BIGINT       NOT NULL REFERENCES liga (id) ON DELETE CASCADE,
    posicion       INTEGER      NOT NULL,
    jugador_id     BIGINT       REFERENCES jugador (id) ON DELETE SET NULL,
    nombre         VARCHAR(120) NOT NULL,
    total          INTEGER      NOT NULL,
    fechas_jugadas INTEGER      NOT NULL,
    clasificado    BOOLEAN      NOT NULL DEFAULT FALSE
);
CREATE INDEX ix_posicion_liga ON posicion_liga (liga_id);
