-- B13: sanciones del juez. Advertencia (solo queda anotada), pierde la partida (el rival gana su mesa de la
-- ronda en juego) y descalificación (además, drop y sin premios). Al sacarla, la mesa vuelve a como estaba:
-- por eso se guarda cómo estaba antes.
CREATE TABLE sancion (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evento_id             BIGINT       NOT NULL REFERENCES evento (id) ON DELETE CASCADE,
    inscripcion_id        BIGINT       NOT NULL REFERENCES inscripcion (id) ON DELETE CASCADE,
    tipo                  VARCHAR(20)  NOT NULL CONSTRAINT ck_sancion_tipo CHECK (tipo IN ('ADVERTENCIA', 'PIERDE_PARTIDA', 'DESCALIFICACION')),
    motivo                VARCHAR(200) NOT NULL,
    cargada_por_id        BIGINT       REFERENCES usuario (id),
    creada_en             TIMESTAMPTZ  NOT NULL DEFAULT now(),
    partido_id            BIGINT       REFERENCES partido (id) ON DELETE SET NULL,
    antes_en_juego        BOOLEAN,
    antes_ganador_id      BIGINT       REFERENCES jugador (id),
    antes_games_ganador   INTEGER,
    antes_games_perdedor  INTEGER,
    antes_drop_en_ronda   INTEGER
);
CREATE INDEX ix_sancion_evento ON sancion (evento_id);
