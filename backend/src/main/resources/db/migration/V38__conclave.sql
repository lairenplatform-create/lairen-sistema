-- B24: Cónclave de Campeones. El campeón de cada Clasificatorio va al Cónclave y el de cada Copa tiene inscripción
-- gratis a un Clasificatorio: son pases como los del Nacional, con otro destino. Los de antes son todos al Nacional.
ALTER TABLE evento DROP CONSTRAINT ck_evento_tipo;
ALTER TABLE evento ADD CONSTRAINT ck_evento_tipo CHECK (tipo IN ('TORNEO', 'COPA', 'REGIONAL', 'CLASIFICATORIO',
    'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP', 'REPECHAJE', 'CONCLAVE'));

ALTER TABLE pase_nacional ADD COLUMN destino VARCHAR(20) NOT NULL DEFAULT 'NACIONAL'
    CONSTRAINT ck_pase_destino CHECK (destino IN ('NACIONAL', 'CONCLAVE', 'CLASIFICATORIO'));
