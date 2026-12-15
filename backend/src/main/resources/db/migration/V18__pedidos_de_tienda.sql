-- V18: tiendas que se registran solas (B3). Una persona con cuenta pide su tienda, el admin la aprueba o la
-- rechaza con un motivo. Las tiendas nuevas quedan fuera del torneo Entretienda: el torneo sigue siendo de
-- las 3 de siempre (en_torneo), que no se tocan.

ALTER TABLE tienda
    ALTER COLUMN regla DROP NOT NULL,
    ALTER COLUMN dia_juego TYPE VARCHAR(80),
    ADD COLUMN en_torneo  BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN provincia  VARCHAR(40),
    ADD COLUMN ciudad     VARCHAR(80),
    ADD COLUMN instagram  VARCHAR(60);

UPDATE tienda SET en_torneo = TRUE WHERE regla IN ('DEALERS', 'ANTIGUA', 'CITADEL');

CREATE TABLE pedido_tienda (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id  BIGINT       NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    nombre      VARCHAR(60)  NOT NULL,
    dias_juego  VARCHAR(80)  NOT NULL,
    direccion   VARCHAR(200) NOT NULL,
    provincia   VARCHAR(40)  NOT NULL,
    ciudad      VARCHAR(80),
    whatsapp    VARCHAR(30)  NOT NULL,
    instagram   VARCHAR(60),
    estado      VARCHAR(10)  NOT NULL
                CONSTRAINT ck_pedido_tienda_estado CHECK (estado IN ('PENDIENTE', 'RECHAZADO', 'APROBADO')),
    motivo      VARCHAR(500),
    tienda_id   BIGINT REFERENCES tienda (id) ON DELETE SET NULL,
    creado_en   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    cambiado_en TIMESTAMPTZ  NOT NULL DEFAULT now()
);

-- una sola sin aprobar por persona (la que está esperando o la que le rechazaron)
CREATE UNIQUE INDEX ux_pedido_tienda_abierto ON pedido_tienda (usuario_id) WHERE estado <> 'APROBADO';
CREATE INDEX ix_pedido_tienda_estado ON pedido_tienda (estado);
