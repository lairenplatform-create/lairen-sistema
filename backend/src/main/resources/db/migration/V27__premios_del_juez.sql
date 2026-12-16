-- B12: el juez suma premios propios, aparte de los de la tienda. cargado_por = el juez (null = de la
-- tienda). Por rango de puestos, o "aparte" (un sorteo): sin rango y, si ya se dio, con el jugador.
ALTER TABLE premio_evento ADD COLUMN cargado_por_id BIGINT REFERENCES usuario (id);
ALTER TABLE premio_evento ADD COLUMN jugador_id BIGINT REFERENCES jugador (id);
ALTER TABLE premio_evento ALTER COLUMN desde DROP NOT NULL;
ALTER TABLE premio_evento ALTER COLUMN hasta DROP NOT NULL;
ALTER TABLE premio_evento ADD CONSTRAINT ck_premio_aparte CHECK (
    (desde IS NOT NULL AND hasta IS NOT NULL AND jugador_id IS NULL)
    OR (desde IS NULL AND hasta IS NULL AND cargado_por_id IS NOT NULL));
