-- B11: cada premio va de un puesto a otro (1° = 1 a 1, "5° a 8°", "Top 8" = 1 a 8) y en el orden que
-- los carga la tienda, de mejor a peor: cada jugador se lleva solo el primero que le toca.
ALTER TABLE premio_evento DROP CONSTRAINT uq_premio_evento_posicion;
ALTER TABLE premio_evento DROP CONSTRAINT ck_premio_posicion;
ALTER TABLE premio_evento RENAME COLUMN posicion TO desde;
ALTER TABLE premio_evento ADD COLUMN hasta INTEGER;
ALTER TABLE premio_evento ADD COLUMN orden INTEGER;
UPDATE premio_evento SET hasta = desde, orden = desde;
ALTER TABLE premio_evento ALTER COLUMN hasta SET NOT NULL;
ALTER TABLE premio_evento ALTER COLUMN orden SET NOT NULL;
ALTER TABLE premio_evento ADD CONSTRAINT ck_premio_rango CHECK (desde >= 1 AND hasta >= desde AND hasta <= 256);
