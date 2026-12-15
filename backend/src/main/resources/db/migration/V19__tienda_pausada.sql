-- El admin pausa una tienda (B3): su equipo deja de tener el modo tienda hasta que la reactive.
ALTER TABLE tienda ADD COLUMN pausada BOOLEAN NOT NULL DEFAULT FALSE;
