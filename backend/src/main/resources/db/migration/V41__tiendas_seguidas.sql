-- Las tiendas que sigue cada cuenta: sus eventos y sus ligas le aparecen primero.
CREATE TABLE tienda_seguida (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT NOT NULL REFERENCES usuario (id) ON DELETE CASCADE,
    tienda_id  BIGINT NOT NULL REFERENCES tienda (id) ON DELETE CASCADE,
    CONSTRAINT uq_tienda_seguida UNIQUE (usuario_id, tienda_id)
);
CREATE INDEX ix_tienda_seguida_tienda ON tienda_seguida (tienda_id);
