// Antes de la prueba: crea la cuenta del admin en la base, ya migrada por el back (Playwright levanta los
// servidores antes de esto). El admin es una cuenta como cualquier otra con el modo admin (B1); en
// producción se registra como jugador y va en ADMINS. Acá se inserta directo, con la clave hasheada en
// BCrypt por Postgres (pgcrypto), para no depender de los mails.

import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ADMIN } from './datos.mjs'

export default function globalSetup() {
  const sql = `CREATE EXTENSION IF NOT EXISTS pgcrypto;
    INSERT INTO usuario (username, password_hash, admin) VALUES ('${ADMIN.usuario}', crypt('${ADMIN.clave}', gen_salt('bf', 10)), true);`
  execSync('docker compose exec -T postgres psql -U torneo -d torneo -v ON_ERROR_STOP=1', {
    cwd: dirname(fileURLToPath(import.meta.url)), input: sql, stdio: ['pipe', 'inherit', 'inherit'],
  })
}
