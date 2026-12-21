-- El admin arma eventos en una convención: el lugar se guarda como una tienda marcada, sin equipo, que no aparece
-- en la lista de tiendas. Así el evento, las tablas y los pases funcionan como en cualquier tienda.
ALTER TABLE tienda ADD COLUMN convencion BOOLEAN NOT NULL DEFAULT FALSE;
