-- =====================================================================
-- V11: cuentas de jugador (S3).
--   - usuario.email: obligatorio para los jugadores, único sin importar mayúsculas.
--   - usuario.email_confirmado: un jugador no entra hasta confirmarlo.
--   - usuario.jugador_id: el jugador de las tablas de esa cuenta (se crea al confirmar el email).
--   - El nombre de usuario pasa a ser único sin importar mayúsculas ("Juan" y "juan" son el mismo).
--   - codigo_cuenta: los códigos de los links de los mails (confirmar email, nueva contraseña).
--     Se guarda solo el hash SHA-256: con la base no se pueden usar los links.
-- =====================================================================

ALTER TABLE usuario ADD COLUMN email VARCHAR(254);
ALTER TABLE usuario ADD COLUMN email_confirmado BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE usuario ADD COLUMN jugador_id BIGINT UNIQUE REFERENCES jugador (id) ON DELETE SET NULL;
ALTER TABLE usuario ADD COLUMN creado_en TIMESTAMPTZ NOT NULL DEFAULT now();

CREATE UNIQUE INDEX uq_usuario_email ON usuario (lower(email));
CREATE UNIQUE INDEX uq_usuario_username_minusculas ON usuario (lower(username));

ALTER TABLE usuario ADD CONSTRAINT ck_usuario_jugador
    CHECK (rol <> 'JUGADOR' OR (email IS NOT NULL AND nombre IS NOT NULL));

CREATE TABLE codigo_cuenta (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id  BIGINT      NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    tipo        VARCHAR(20) NOT NULL CONSTRAINT ck_codigo_cuenta_tipo CHECK (tipo IN ('CONFIRMAR_EMAIL', 'NUEVA_CLAVE')),
    hash        VARCHAR(64) NOT NULL UNIQUE,
    vence_en    TIMESTAMPTZ NOT NULL
);

CREATE INDEX ix_codigo_cuenta_usuario ON codigo_cuenta (usuario_id);
