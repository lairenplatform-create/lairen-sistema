-- B20: repechaje de las ligas con pase y la tabla de pases al Nacional (la reusan regionales, copas y extras).
ALTER TABLE evento DROP CONSTRAINT ck_evento_tipo;
ALTER TABLE evento ADD CONSTRAINT ck_evento_tipo CHECK (tipo IN ('TORNEO', 'COPA', 'REGIONAL', 'CLASIFICATORIO',
    'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP', 'REPECHAJE'));
-- El repechaje no tiene suizo (0 rondas) y con 2 jugadores la llave es de 2.
ALTER TABLE evento DROP CONSTRAINT ck_evento_rondas;
ALTER TABLE evento ADD CONSTRAINT ck_evento_rondas CHECK (rondas_suizas IS NULL OR rondas_suizas BETWEEN 0 AND 15);
ALTER TABLE evento DROP CONSTRAINT ck_evento_top_cut;
ALTER TABLE evento ADD CONSTRAINT ck_evento_top_cut CHECK (top_cut IS NULL OR top_cut IN (2, 4, 8, 16, 32));

-- El repechaje se arma una sola vez por liga: con evento, o resuelto sin evento (uno solo o nadie sin pase).
ALTER TABLE liga
    ADD COLUMN repechaje_id      BIGINT REFERENCES evento (id) ON DELETE SET NULL,
    ADD COLUMN repechaje_armado  BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE pase_nacional (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    jugador_id BIGINT       NOT NULL REFERENCES jugador (id) ON DELETE CASCADE,
    origen     VARCHAR(20)  NOT NULL CONSTRAINT ck_pase_origen CHECK (origen IN ('LIGA', 'REPECHAJE')),
    liga_id    BIGINT       REFERENCES liga (id) ON DELETE SET NULL,
    evento_id  BIGINT       REFERENCES evento (id) ON DELETE SET NULL,
    motivo     VARCHAR(200) NOT NULL,
    creado_en  TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE INDEX ix_pase_jugador ON pase_nacional (jugador_id);
CREATE INDEX ix_pase_liga ON pase_nacional (liga_id);

-- Las ligas ya cerradas (B18) pasan sus clasificados a la tabla de pases.
INSERT INTO pase_nacional (jugador_id, origen, liga_id, motivo)
SELECT p.jugador_id, 'LIGA', p.liga_id, 'Clasificado en ' || l.nombre
FROM posicion_liga p JOIN liga l ON l.id = p.liga_id
WHERE p.clasificado AND p.jugador_id IS NOT NULL;
