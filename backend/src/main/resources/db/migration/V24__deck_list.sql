-- B8: el evento puede pedir deck list, con plazo para cargarla (null = hasta que empieza). La lista se
-- guarda tal cual la pega el jugador; los subtipos salen de su línea "Subtipos:".
ALTER TABLE evento ADD COLUMN pide_lista BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE evento ADD COLUMN lista_hasta TIMESTAMPTZ;
ALTER TABLE inscripcion ADD COLUMN deck_list TEXT;
ALTER TABLE inscripcion ADD COLUMN subtipos VARCHAR(120);
