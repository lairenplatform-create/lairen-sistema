-- Quien jugó antes de tener cuenta pide que le sumen esos resultados. La fila existe mientras espera al admin.
CREATE TABLE pedido_historial (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL UNIQUE REFERENCES usuario (id) ON DELETE CASCADE,
    jugador_id BIGINT NOT NULL REFERENCES jugador (id) ON DELETE CASCADE,
    creado_en  TIMESTAMPTZ NOT NULL
);
CREATE INDEX ix_pedido_historial_jugador ON pedido_historial (jugador_id);
