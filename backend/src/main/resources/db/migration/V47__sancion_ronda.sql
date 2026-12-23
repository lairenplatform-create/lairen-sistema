-- En qué ronda fue cada sanción, también las advertencias (que no tocan ninguna mesa).
ALTER TABLE sancion ADD COLUMN ronda INTEGER;
UPDATE sancion SET ronda = p.ronda FROM partido p WHERE p.id = sancion.partido_id;
