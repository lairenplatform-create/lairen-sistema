-- B15: el admin asigna jueces a un evento (solo a quien ya es juez de alguna tienda). Cada uno recibe un mail y
-- acepta o rechaza (rechazar borra la fila). Con alguno aceptado, los jueces de la tienda no llevan ese evento.
CREATE TABLE juez_evento (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    evento_id       BIGINT      NOT NULL REFERENCES evento (id) ON DELETE CASCADE,
    usuario_id      BIGINT      NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    aceptado        BOOLEAN     NOT NULL DEFAULT FALSE,
    asignado_por_id BIGINT      REFERENCES usuario (id) ON DELETE SET NULL,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_juez_evento UNIQUE (evento_id, usuario_id)
);
CREATE INDEX ix_juez_evento_usuario ON juez_evento (usuario_id);
