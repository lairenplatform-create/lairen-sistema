-- B16: la liga de una tienda. Sus fechas son eventos de la tienda (evento.liga_id). Las reglas se eligen al crearla y
-- no se cambian una vez arrancada (desde que una fecha empieza). 0 = esa regla no se usa.
CREATE TABLE liga (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tienda_id         BIGINT      NOT NULL REFERENCES tienda (id) ON DELETE CASCADE,
    nombre            VARCHAR(80) NOT NULL,
    puntos_victoria   INTEGER     NOT NULL DEFAULT 3,
    puntos_empate     INTEGER     NOT NULL DEFAULT 1,
    puntos_derrota    INTEGER     NOT NULL DEFAULT 0,
    descartes         INTEGER     NOT NULL DEFAULT 0,
    puntos_asistencia INTEGER     NOT NULL DEFAULT 0,
    extra_ganador     INTEGER     NOT NULL DEFAULT 0,
    creada_por_id     BIGINT      REFERENCES usuario (id) ON DELETE SET NULL,
    creada_en         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT ck_liga_reglas CHECK (puntos_victoria BETWEEN 0 AND 100 AND puntos_empate BETWEEN 0 AND 100
        AND puntos_derrota BETWEEN 0 AND 100 AND descartes BETWEEN 0 AND 50 AND puntos_asistencia BETWEEN 0 AND 100
        AND extra_ganador BETWEEN 0 AND 100)
);
CREATE INDEX ix_liga_tienda ON liga (tienda_id);

ALTER TABLE evento ADD COLUMN liga_id BIGINT REFERENCES liga (id) ON DELETE SET NULL;
CREATE INDEX ix_evento_liga ON evento (liga_id);

-- Ajustes manuales: suman o restan puntos con motivo, y se ven en la tabla pública.
CREATE TABLE ajuste_liga (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    liga_id        BIGINT       NOT NULL REFERENCES liga (id) ON DELETE CASCADE,
    jugador_id     BIGINT       NOT NULL REFERENCES jugador (id) ON DELETE CASCADE,
    puntos         INTEGER      NOT NULL CONSTRAINT ck_ajuste_puntos CHECK (puntos <> 0 AND puntos BETWEEN -1000 AND 1000),
    motivo         VARCHAR(200) NOT NULL,
    cargado_por_id BIGINT       REFERENCES usuario (id) ON DELETE SET NULL,
    creado_en      TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_ajuste_liga ON ajuste_liga (liga_id);
