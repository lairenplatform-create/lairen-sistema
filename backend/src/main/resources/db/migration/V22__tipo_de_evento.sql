-- B6: cada evento tiene tipo y nombre. Los que ya existen son fechas de liga del Torneo Entretienda
-- (las únicas con semana); los torneos de las tiendas y los especiales del admin no tienen semana.
ALTER TABLE evento ADD COLUMN tipo VARCHAR(20) NOT NULL DEFAULT 'FECHA_LIGA';
ALTER TABLE evento ALTER COLUMN tipo DROP DEFAULT;
ALTER TABLE evento ADD COLUMN nombre VARCHAR(80);
ALTER TABLE evento ALTER COLUMN semana_id DROP NOT NULL;
ALTER TABLE evento ADD CONSTRAINT ck_evento_tipo CHECK (tipo IN ('TORNEO', 'FECHA_LIGA', 'COPA', 'REGIONAL',
    'CLASIFICATORIO', 'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP'));
ALTER TABLE evento ADD CONSTRAINT ck_evento_semana_de_liga CHECK ((tipo = 'FECHA_LIGA') = (semana_id IS NOT NULL));
CREATE INDEX ix_evento_dia ON evento (dia) WHERE semana_id IS NULL;
