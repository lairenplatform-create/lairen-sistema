-- Mis datos (foto, dónde juega, cambio de email a confirmar) y qué ven los demás en su perfil.
ALTER TABLE usuario
    ADD COLUMN email_nuevo       VARCHAR(254), -- pedido, sin confirmar todavía: sigue valiendo el de siempre
    ADD COLUMN provincia         VARCHAR(40),
    ADD COLUMN tienda_siempre_id BIGINT REFERENCES tienda (id) ON DELETE SET NULL,
    ADD COLUMN foto_version      INT,
    ADD COLUMN ver_resultados    BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN ver_rivales       BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN ver_lugar         BOOLEAN NOT NULL DEFAULT TRUE;

-- La foto va aparte para no traerla cada vez que se lee una cuenta.
CREATE TABLE foto_usuario (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT      NOT NULL UNIQUE REFERENCES usuario (id) ON DELETE CASCADE,
    tipo       VARCHAR(30) NOT NULL,
    datos      BYTEA       NOT NULL
);

ALTER TABLE codigo_cuenta DROP CONSTRAINT ck_codigo_cuenta_tipo;
ALTER TABLE codigo_cuenta ADD CONSTRAINT ck_codigo_cuenta_tipo
    CHECK (tipo IN ('CONFIRMAR_EMAIL', 'NUEVA_CLAVE', 'CAMBIAR_EMAIL'));
