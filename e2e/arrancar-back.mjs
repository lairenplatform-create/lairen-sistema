// Levanta el back para la prueba E2E: crea la base vacía (compose.yaml), compila el jar (salvo con E2E_SIN_BUILD=1) y lo corre contra la
// base de compose.yaml, en el puerto 8082. Corre desde esta carpeta para no leer el backend/.env de
// desarrollo (y sin RESEND_API_KEY: los mails se escriben en salida/back.log, de donde la prueba
// saca los links de confirmación).

import { execSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ADMIN, PUERTOS } from './datos.mjs'

const aca = dirname(fileURLToPath(import.meta.url))
const backend = join(aca, '..', 'backend')
const mvnw = `"${join(backend, process.platform === 'win32' ? 'mvnw.cmd' : 'mvnw')}"`

// una base vacía en cada corrida (Playwright arranca los servidores antes del globalSetup)
execSync('docker compose down --volumes', { cwd: aca, stdio: 'inherit' })
execSync('docker compose up --detach --wait', { cwd: aca, stdio: 'inherit' })

if (process.env.E2E_SIN_BUILD !== '1') {
  execSync(`${mvnw} -q -B package -DskipTests`, { cwd: backend, stdio: 'inherit' })
}
const jar = 'lairen-sistema.jar' // <finalName> del pom
if (!existsSync(join(backend, 'target', jar))) throw new Error('No encontré backend/target/lairen-sistema.jar')

mkdirSync(join(aca, 'salida'), { recursive: true })
rmSync(join(aca, 'salida', 'back.log'), { force: true })

const back = spawn('java', ['-jar', join(backend, 'target', jar)], {
  cwd: aca,
  stdio: 'inherit',
  env: {
    ...process.env,
    PORT: String(PUERTOS.back),
    SPRING_DATASOURCE_URL: `jdbc:postgresql://localhost:${PUERTOS.base}/torneo`,
    SPRING_DATASOURCE_USERNAME: 'torneo',
    SPRING_DATASOURCE_PASSWORD: 'torneo',
    SPRING_DOCKER_COMPOSE_ENABLED: 'false',
    JWT_SECRET: 'secreto-de-la-prueba-e2e-no-sirve-para-nada-mas-0123456789',
    // la cuenta la crea global-setup.ts (todavía no existe al arrancar: el back avisa y sigue)
    ADMINS: ADMIN.usuario,
    FRONT_URL: `http://localhost:${PUERTOS.front}`,
    RESEND_API_KEY: '',
    GOOGLE_CLIENT_ID: '',
    LOGGING_FILE_NAME: join(aca, 'salida', 'back.log'),
    // todos los navegadores de la prueba salen de la misma IP y navegan mucho más rápido que una
    // persona: sin esto se corta con 429 (el límite real se prueba en LimiteLoginTest)
    SEGURIDAD_LIMITES_APIPORIP_CANTIDAD: '100000',
    SEGURIDAD_LIMITES_VIVOPORIP_CANTIDAD: '100000',
    SEGURIDAD_LIMITES_APIPORUSUARIO_CANTIDAD: '100000',
  },
})
const cortar = () => back.kill()
process.on('SIGINT', cortar)
process.on('SIGTERM', cortar)
process.on('exit', cortar)
back.on('exit', (codigo) => process.exit(codigo ?? 0))
