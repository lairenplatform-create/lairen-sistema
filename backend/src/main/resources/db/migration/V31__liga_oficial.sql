-- B17: una liga es oficial (8 fechas) o de tienda, y puede dar pase al Nacional. Las oficiales y las que dan pase
-- las aprueba el admin: hasta entonces no se ven en público. Rechazada, vuelve a la tienda con el motivo.
ALTER TABLE liga
    ADD COLUMN oficial        BOOLEAN      NOT NULL DEFAULT FALSE,
    ADD COLUMN pase_nacional  BOOLEAN      NOT NULL DEFAULT FALSE,
    ADD COLUMN estado         VARCHAR(12)  NOT NULL DEFAULT 'APROBADO'
        CONSTRAINT ck_liga_estado CHECK (estado IN ('PENDIENTE', 'RECHAZADO', 'APROBADO')),
    ADD COLUMN motivo_rechazo VARCHAR(200);
CREATE INDEX ix_liga_estado ON liga (estado);
