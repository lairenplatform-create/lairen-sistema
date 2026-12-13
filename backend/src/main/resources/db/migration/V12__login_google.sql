-- =====================================================================
-- V12: entrar con Google (S4).
--   - usuario.google_sub: el id de la cuenta de Google ("sub" del token). Único.
--   - password_hash pasa a ser opcional, pero solo para jugadores: una cuenta creada con Google
--     no tiene contraseña hasta que elige una con "Me olvidé la contraseña".
-- =====================================================================

ALTER TABLE usuario ADD COLUMN google_sub VARCHAR(255) UNIQUE;

ALTER TABLE usuario ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE usuario ADD CONSTRAINT ck_usuario_clave
    CHECK (password_hash IS NOT NULL OR (rol = 'JUGADOR' AND google_sub IS NOT NULL));
