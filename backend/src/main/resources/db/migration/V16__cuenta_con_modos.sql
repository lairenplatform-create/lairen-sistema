-- =====================================================================
-- V16: una sola cuenta con modos (jugador, tienda, juez y admin).
--   - miembro_tienda: quién está en el equipo de cada tienda y con qué rol (DUENO, ORGANIZADOR, JUEZ).
--     Una persona puede estar en varias tiendas. Los usuarios de tienda pasan a dueños y los jueces a
--     jueces de su tienda: siguen entrando con el mismo usuario y contraseña.
--   - usuario.admin: el modo admin. Lo deciden las variables de entorno (ADMINS) al arrancar.
--   - Se van usuario.rol, usuario.tienda_id y tienda.juez_activo_id: todos los jueces del equipo pueden
--     entrar. No se borra ningún usuario ni ninguna fecha.
-- =====================================================================

CREATE TABLE miembro_tienda (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id  BIGINT      NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    tienda_id   BIGINT      NOT NULL REFERENCES tienda (id) ON DELETE CASCADE,
    rol         VARCHAR(12) NOT NULL CONSTRAINT ck_miembro_tienda_rol CHECK (rol IN ('DUENO', 'ORGANIZADOR', 'JUEZ')),
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_miembro_tienda UNIQUE (usuario_id, tienda_id)
);

CREATE INDEX ix_miembro_tienda_tienda ON miembro_tienda (tienda_id);

INSERT INTO miembro_tienda (usuario_id, tienda_id, rol)
SELECT id, tienda_id, CASE rol WHEN 'TIENDA' THEN 'DUENO' ELSE 'JUEZ' END
  FROM usuario
 WHERE tienda_id IS NOT NULL;

ALTER TABLE usuario ADD COLUMN admin BOOLEAN NOT NULL DEFAULT FALSE;
UPDATE usuario SET admin = TRUE WHERE rol = 'ADMIN';

ALTER TABLE tienda DROP COLUMN juez_activo_id;

-- las reglas que miraban el rol pasan a mirar el email: una cuenta con email es la de una persona (jugador)
ALTER TABLE usuario DROP CONSTRAINT ck_usuario_jugador;
ALTER TABLE usuario ADD CONSTRAINT ck_usuario_jugador CHECK (email IS NULL OR nombre IS NOT NULL);
ALTER TABLE usuario DROP CONSTRAINT ck_usuario_clave;
ALTER TABLE usuario ADD CONSTRAINT ck_usuario_clave
    CHECK (password_hash IS NOT NULL OR (email IS NOT NULL AND google_sub IS NOT NULL));

DROP INDEX uq_usuario_tienda_unico;
ALTER TABLE usuario DROP CONSTRAINT ck_usuario_nombre_juez;
ALTER TABLE usuario DROP CONSTRAINT ck_usuario_tienda;
ALTER TABLE usuario DROP CONSTRAINT ck_usuario_rol;
ALTER TABLE usuario DROP COLUMN tienda_id;
ALTER TABLE usuario DROP COLUMN rol;
