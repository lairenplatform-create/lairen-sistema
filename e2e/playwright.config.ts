// Prueba de punta a punta (S8): el back real contra una base vacía, el front de Vite y Chrome.
//   npm test            corre la prueba (sin ventana)
//   npm run ui          modo visual: paso a paso, con capturas de cada momento
//   npm run reporte     el reporte de la última corrida (con la traza si falló)

import { defineConfig, devices } from '@playwright/test'
import { PUERTOS } from './datos.mjs'

export default defineConfig({
  testDir: './tests',
  timeout: 5 * 60_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: [['list'], ['html', { open: 'never' }]],
  globalSetup: './global-setup.ts',
  globalTeardown: './global-teardown.ts',
  use: {
    baseURL: `http://localhost:${PUERTOS.front}`,
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
    trace: 'on',
    video: 'retain-on-failure',
    screenshot: 'on',
    actionTimeout: 15_000,
  },
  projects: [{ name: 'chrome', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'node arrancar-back.mjs',
      url: `http://localhost:${PUERTOS.back}/actuator/health`,
      timeout: 5 * 60_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `npm --prefix ../frontend run dev -- --port ${PUERTOS.front}`,
      url: `http://localhost:${PUERTOS.front}`,
      timeout: 2 * 60_000,
      reuseExistingServer: false,
      env: { VITE_API_URL: `http://localhost:${PUERTOS.back}`, VITE_GOOGLE_CLIENT_ID: '' },
    },
  ],
})
