-- B22: pases de más que suma el admin a un evento terminado o a una liga cerrada (van en cascada, con motivo).
ALTER TABLE pase_nacional DROP CONSTRAINT ck_pase_origen;
ALTER TABLE pase_nacional ADD CONSTRAINT ck_pase_origen CHECK (origen IN ('LIGA', 'REPECHAJE', 'EVENTO', 'EXTRA'));
CREATE INDEX ix_pase_evento ON pase_nacional (evento_id);
