-- B21: regionales (pases según los que jugaron) y Winter/Summer Cup (4 pases). Al terminar, el admin confirma la
-- propuesta; los pases quedan con origen EVENTO y el evento marcado para no confirmarlos dos veces.
ALTER TABLE pase_nacional DROP CONSTRAINT ck_pase_origen;
ALTER TABLE pase_nacional ADD CONSTRAINT ck_pase_origen CHECK (origen IN ('LIGA', 'REPECHAJE', 'EVENTO'));
ALTER TABLE evento ADD COLUMN pases_confirmados BOOLEAN NOT NULL DEFAULT FALSE;
