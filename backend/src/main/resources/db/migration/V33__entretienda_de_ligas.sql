-- B19: el Torneo Entretienda pasa a ser la suma de las ligas que elige el admin, por semana de calendario.
-- Lo viejo era de prueba y se borra (decisión del usuario): las fechas con semana y las no jugadas, con sus
-- resultados, partidos y premios (en cascada). Se van las semanas, la marca en_torneo y el tipo FECHA_LIGA.
DELETE FROM evento WHERE semana_id IS NOT NULL OR estado = 'NO_JUGADA' OR tipo = 'FECHA_LIGA';

ALTER TABLE evento DROP CONSTRAINT ck_evento_semana_de_liga;
DROP INDEX ix_evento_dia;
ALTER TABLE evento DROP COLUMN semana_id;
DROP TABLE semana;
CREATE INDEX ix_evento_dia ON evento (dia);

ALTER TABLE evento DROP CONSTRAINT ck_evento_estado;
ALTER TABLE evento ADD CONSTRAINT ck_evento_estado CHECK (estado IN ('PROXIMA', 'EN_CURSO', 'TERMINADA'));
ALTER TABLE evento DROP CONSTRAINT ck_evento_tipo;
ALTER TABLE evento ADD CONSTRAINT ck_evento_tipo CHECK (tipo IN ('TORNEO', 'COPA', 'REGIONAL', 'CLASIFICATORIO',
    'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP'));

ALTER TABLE tienda DROP COLUMN en_torneo;

CREATE TABLE entretienda (
    id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre        VARCHAR(80) NOT NULL,
    creado_por_id BIGINT      REFERENCES usuario (id) ON DELETE SET NULL,
    creado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE entretienda_liga (
    entretienda_id BIGINT NOT NULL REFERENCES entretienda (id) ON DELETE CASCADE,
    liga_id        BIGINT NOT NULL REFERENCES liga (id) ON DELETE CASCADE,
    PRIMARY KEY (entretienda_id, liga_id)
);
