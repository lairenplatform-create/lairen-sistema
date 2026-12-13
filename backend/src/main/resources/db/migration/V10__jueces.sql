-- =====================================================================
-- V10: jueces y usuarios activos (S2).
--   - Roles nuevos: JUEZ (asignado a una tienda) y JUGADOR (cuentas de jugador, S3).
--   - usuario.activo: un usuario desactivado no puede entrar (no se borra nada).
--   - usuario.nombre: nombre completo (obligatorio para los jueces).
--   - tienda.juez_activo_id: el único juez de la tienda que puede entrar. Null = arbitra la
--     propia tienda ("juez de tienda").
--   - Un solo usuario TIENDA por tienda.
-- Los usuarios de las tiendas los crea un script SQL que NO está en el repo (privado/).
-- =====================================================================

ALTER TABLE usuario DROP CONSTRAINT ck_usuario_rol;
ALTER TABLE usuario ADD CONSTRAINT ck_usuario_rol CHECK (rol IN ('ADMIN', 'TIENDA', 'JUEZ', 'JUGADOR'));

ALTER TABLE usuario DROP CONSTRAINT ck_usuario_tienda;
ALTER TABLE usuario ADD CONSTRAINT ck_usuario_tienda
    CHECK ((rol IN ('TIENDA', 'JUEZ')) = (tienda_id IS NOT NULL));

ALTER TABLE usuario ADD COLUMN activo BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE usuario ADD COLUMN nombre VARCHAR(120);
ALTER TABLE usuario ADD CONSTRAINT ck_usuario_nombre_juez CHECK (rol <> 'JUEZ' OR nombre IS NOT NULL);

-- Si alguna tienda tiene más de un usuario TIENDA (cargados antes desde el panel), queda el más viejo
DELETE FROM usuario u
 WHERE u.rol = 'TIENDA'
   AND EXISTS (SELECT 1 FROM usuario o WHERE o.rol = 'TIENDA' AND o.tienda_id = u.tienda_id AND o.id < u.id);

CREATE UNIQUE INDEX uq_usuario_tienda_unico ON usuario (tienda_id) WHERE rol = 'TIENDA';

ALTER TABLE tienda ADD COLUMN juez_activo_id BIGINT REFERENCES usuario (id) ON DELETE SET NULL;
