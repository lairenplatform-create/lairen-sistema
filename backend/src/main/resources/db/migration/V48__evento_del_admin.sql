-- Lo que el admin elige al armar un evento: dónde es si no es en la tienda, a qué da pases y cuántos de más.
ALTER TABLE evento ADD COLUMN direccion VARCHAR(200);
ALTER TABLE evento ADD COLUMN pases_destino VARCHAR(20);
ALTER TABLE evento ADD COLUMN pases_extra INTEGER NOT NULL DEFAULT 0;
ALTER TABLE evento ADD COLUMN pases_motivo VARCHAR(150);

UPDATE evento SET pases_destino = CASE tipo
    WHEN 'CLASIFICATORIO' THEN 'CONCLAVE'
    WHEN 'COPA' THEN 'CLASIFICATORIO'
    ELSE 'NACIONAL' END
WHERE tipo IN ('REGIONAL', 'WINTER_CUP', 'SUMMER_CUP', 'NACIONAL', 'CLASIFICATORIO', 'COPA');
