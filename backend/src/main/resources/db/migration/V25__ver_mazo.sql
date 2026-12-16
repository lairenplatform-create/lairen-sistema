-- B9: los 5 minutos para ver el mazo del rival y sidear antes de cada ronda son opcionales por evento
-- (solo en los que piden deck list).
ALTER TABLE evento ADD COLUMN ver_mazo BOOLEAN NOT NULL DEFAULT FALSE;
