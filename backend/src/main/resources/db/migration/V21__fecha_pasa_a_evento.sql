-- B6: "fecha" pasa a llamarse "evento" en toda la app. Solo se renombra: no se borra ni se mueve ningún dato
-- (las fechas del Torneo Entretienda quedan como están, con el nombre nuevo).
ALTER TABLE fecha RENAME TO evento;
ALTER TABLE resultado_fecha RENAME TO resultado_evento;
ALTER TABLE premio_fecha RENAME TO premio_evento;
ALTER TABLE resultado_evento RENAME COLUMN fecha_id TO evento_id;
ALTER TABLE premio_evento RENAME COLUMN fecha_id TO evento_id;
ALTER TABLE partido RENAME COLUMN fecha_id TO evento_id;
ALTER TABLE inscripcion RENAME COLUMN fecha_id TO evento_id;
ALTER TABLE emparejamiento RENAME COLUMN fecha_id TO evento_id;

-- Constraints, índices y secuencias con "fecha" en el nombre, para que todo diga lo mismo.
DO $$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT c.conname, t.relname FROM pg_constraint c JOIN pg_class t ON t.oid = c.conrelid
             JOIN pg_namespace n ON n.oid = t.relnamespace
             WHERE n.nspname = current_schema() AND c.conname LIKE '%fecha%' LOOP
        EXECUTE format('ALTER TABLE %I RENAME CONSTRAINT %I TO %I', r.relname, r.conname, replace(r.conname, 'fecha', 'evento'));
    END LOOP;
    FOR r IN SELECT i.relname FROM pg_class i JOIN pg_namespace n ON n.oid = i.relnamespace
             WHERE n.nspname = current_schema() AND i.relkind IN ('i', 'S') AND i.relname LIKE '%fecha%' LOOP
        EXECUTE format('ALTER %s %I RENAME TO %I',
                       CASE WHEN (SELECT relkind FROM pg_class WHERE relname = r.relname AND relnamespace = (SELECT oid FROM pg_namespace WHERE nspname = current_schema())) = 'S' THEN 'SEQUENCE' ELSE 'INDEX' END,
                       r.relname, replace(r.relname, 'fecha', 'evento'));
    END LOOP;
END $$;
