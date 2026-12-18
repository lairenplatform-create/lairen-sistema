-- B23: temporadas. La 2027 cuenta para el Nacional 2027; el admin la cierra y abre la siguiente.
CREATE TABLE temporada (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    anio       INT         NOT NULL UNIQUE,
    cerrada_en TIMESTAMPTZ
);
INSERT INTO temporada (anio) VALUES (2027);

-- Cada pase cuenta para el Nacional de una temporada; los de antes, para el 2027.
ALTER TABLE pase_nacional ADD COLUMN temporada INT NOT NULL DEFAULT 2027;
ALTER TABLE pase_nacional ALTER COLUMN temporada DROP DEFAULT;
CREATE INDEX ix_pase_temporada ON pase_nacional (temporada);

-- Campeón y subcampeón del Nacional: pase directo al siguiente (origen NACIONAL).
ALTER TABLE pase_nacional DROP CONSTRAINT ck_pase_origen;
ALTER TABLE pase_nacional ADD CONSTRAINT ck_pase_origen CHECK (origen IN ('LIGA', 'REPECHAJE', 'EVENTO', 'EXTRA', 'NACIONAL'));
