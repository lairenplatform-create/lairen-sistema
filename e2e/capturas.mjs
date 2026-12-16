// Capturas para el README: las pantallas que ya no cambian con lo que falta de la hoja de ruta.
// Se sacan con los datos de prueba del front: levantá `npm run dev:mock` en frontend y corré `npm run capturas`.

import { chromium } from '@playwright/test'

const BASE = process.env.BASE ?? 'http://localhost:5173'
const SALIDA = new URL('../docs/capturas/', import.meta.url)

const PANTALLAS = [
  ['eventos', '/eventos'],
  ['tienda', '/tiendas/4'],
  ['perfil', '/jugadores/1'],
]

const navegador = await chromium.launch()
const pagina = await navegador.newPage({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' })
for (const [nombre, ruta] of PANTALLAS) {
  await pagina.goto(BASE + ruta, { waitUntil: 'networkidle' })
  await pagina.waitForFunction(() => !/cargando/i.test(document.body.innerText))
  await pagina.waitForTimeout(800) // que terminen las animaciones de entrada
  await pagina.screenshot({ path: new URL(`${nombre}.png`, SALIDA).pathname.replace(/^\/(\w:)/, '$1') })
  console.log('listo', nombre)
}
await navegador.close()
