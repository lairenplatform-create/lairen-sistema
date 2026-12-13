// Después de la prueba: se borra la base (salvo con E2E_DEJAR_BASE=1, para mirarla).

import { execSync } from 'node:child_process'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

export default function globalTeardown() {
  if (process.env.E2E_DEJAR_BASE === '1') return
  execSync('docker compose down --volumes', { cwd: dirname(fileURLToPath(import.meta.url)), stdio: 'inherit' })
}
