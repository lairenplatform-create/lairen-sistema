-- B7: cada evento se juega a 1 o a 3, el suizo y el top por separado, y tiene un formato en texto libre.
-- Lo ya jugado o en juego queda a 3, como se jugó; lo que no empezó (también las fechas de liga) pasa a 1.
ALTER TABLE evento ADD COLUMN mejor_de_suizo INTEGER NOT NULL DEFAULT 3;
ALTER TABLE evento ADD COLUMN mejor_de_top INTEGER NOT NULL DEFAULT 3;
UPDATE evento SET mejor_de_suizo = 1, mejor_de_top = 1 WHERE estado = 'PROXIMA';
ALTER TABLE evento ALTER COLUMN mejor_de_suizo SET DEFAULT 1;
ALTER TABLE evento ALTER COLUMN mejor_de_top SET DEFAULT 1;
ALTER TABLE evento ADD CONSTRAINT ck_evento_mejor_de CHECK (mejor_de_suizo IN (1, 3) AND mejor_de_top IN (1, 3));
ALTER TABLE evento ADD COLUMN formato VARCHAR(40);
