-- La liga como en la maqueta: se crea con sus fechas, descripción, reglas propias y premios. La tienda la cierra
-- y la puede reabrir. Con pase clasifica siempre el campeón; "clasifican" queda solo en las que ya lo tenían.
ALTER TABLE evento ALTER COLUMN nombre TYPE VARCHAR(100); -- "<liga>, fecha 12"

ALTER TABLE liga
    ADD COLUMN descripcion VARCHAR(500),
    ADD COLUMN formato     VARCHAR(40) NOT NULL DEFAULT 'Construido',
    ADD COLUMN cada        VARCHAR(12) NOT NULL DEFAULT 'SEMANA' CONSTRAINT ck_liga_cada CHECK (cada IN ('SEMANA', 'DOS_SEMANAS', 'MES')),
    ADD COLUMN cupo        INTEGER     NOT NULL DEFAULT 16 CONSTRAINT ck_liga_cupo CHECK (cupo BETWEEN 4 AND 512),
    ADD COLUMN mejor_de    INTEGER     NOT NULL DEFAULT 1 CONSTRAINT ck_liga_mejor_de CHECK (mejor_de IN (1, 3)),
    ADD COLUMN pide_lista  BOOLEAN     NOT NULL DEFAULT FALSE;

CREATE TABLE liga_regla (
    liga_id BIGINT       NOT NULL REFERENCES liga (id) ON DELETE CASCADE,
    orden   INTEGER      NOT NULL,
    texto   VARCHAR(200) NOT NULL,
    PRIMARY KEY (liga_id, orden)
);

CREATE TABLE liga_premio (
    liga_id     BIGINT       NOT NULL REFERENCES liga (id) ON DELETE CASCADE,
    orden       INTEGER      NOT NULL,
    desde       INTEGER      NOT NULL,
    hasta       INTEGER      NOT NULL,
    descripcion VARCHAR(120) NOT NULL,
    PRIMARY KEY (liga_id, orden),
    CONSTRAINT ck_liga_premio CHECK (desde BETWEEN 1 AND hasta)
);
