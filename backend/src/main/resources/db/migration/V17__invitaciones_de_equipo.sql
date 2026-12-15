-- =====================================================================
-- V17: invitaciones al equipo de una tienda (B2).
--   El dueño (o el admin) invita a una cuenta que ya existe, con el rol que va a tener. La persona la
--   acepta o la rechaza desde Mi cuenta; al aceptar pasa a miembro_tienda y la invitación se borra.
--   Una invitación pendiente por persona y tienda.
-- =====================================================================

CREATE TABLE invitacion_tienda (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    tienda_id       BIGINT      NOT NULL REFERENCES tienda (id) ON DELETE CASCADE,
    usuario_id      BIGINT      NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    rol             VARCHAR(12) NOT NULL CONSTRAINT ck_invitacion_tienda_rol CHECK (rol IN ('DUENO', 'ORGANIZADOR', 'JUEZ')),
    invitado_por_id BIGINT      REFERENCES usuario (id) ON DELETE SET NULL,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_invitacion_tienda UNIQUE (tienda_id, usuario_id)
);

CREATE INDEX ix_invitacion_tienda_usuario ON invitacion_tienda (usuario_id);
