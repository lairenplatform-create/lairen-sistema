-- La gestión de eventos como en la maqueta: guardar sin publicar, pausar el tiempo, corte de cualquier tamaño y
-- sumar a alguien por mail (termina su cuenta con un link de 7 días).
ALTER TABLE evento ADD COLUMN publicado BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE evento ADD COLUMN reloj_pausa TIMESTAMPTZ;

ALTER TABLE evento DROP CONSTRAINT ck_evento_top_cut;
ALTER TABLE evento ADD CONSTRAINT ck_evento_top_cut CHECK (top_cut IS NULL OR top_cut >= 2);
ALTER TABLE evento DROP CONSTRAINT IF EXISTS ck_evento_corte;
ALTER TABLE evento DROP CONSTRAINT IF EXISTS ck_fecha_corte;
ALTER TABLE evento ADD CONSTRAINT ck_evento_corte CHECK (corte IS NULL OR corte IN (2, 4, 8, 16, 32, 64, 128, 256, 512));

ALTER TABLE codigo_cuenta DROP CONSTRAINT ck_codigo_cuenta_tipo;
ALTER TABLE codigo_cuenta ADD CONSTRAINT ck_codigo_cuenta_tipo
    CHECK (tipo IN ('CONFIRMAR_EMAIL', 'NUEVA_CLAVE', 'CAMBIAR_EMAIL', 'TERMINAR_CUENTA'));

-- La cuenta que arma una tienda no tiene contraseña hasta que la persona la termina.
ALTER TABLE usuario DROP CONSTRAINT ck_usuario_clave;
ALTER TABLE usuario ADD CONSTRAINT ck_usuario_clave
    CHECK (password_hash IS NOT NULL OR (email IS NOT NULL AND (google_sub IS NOT NULL OR NOT email_confirmado)));
