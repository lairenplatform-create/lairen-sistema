// Ayudas de la prueba E2E: entrar, crear cuentas de jugador (con el link del mail que el back escribe
// en salida/back.log) y leer qué mesas hay.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, type Browser, type Page } from '@playwright/test'
import { CLAVE_JUGADOR } from '../datos.mjs'

const LOG = join(dirname(fileURLToPath(import.meta.url)), '..', 'salida', 'back.log')

/** Entra al panel (admin, tienda o juez). */
export async function entrarAlPanel(page: Page, usuario: string, clave: string) {
  await page.goto('/admin/login')
  await page.getByLabel('Usuario').fill(usuario)
  await page.getByLabel('Contraseña').fill(clave)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await expect(page).not.toHaveURL(/\/admin\/login/)
}

/** El link de confirmación del último mail mandado a ese email (los mails salen en otro hilo). */
async function linkDeConfirmacion(email: string): Promise<string> {
  let link: string | undefined
  await expect.poll(() => {
    const log = readFileSync(LOG, 'utf-8')
    const desde = log.lastIndexOf(`para ${email} -`)
    link = desde < 0 ? undefined : log.slice(desde).match(/https?:\/\/\S+\/cuenta\/confirmar\?codigo=[\w%-]+/)?.[0]
    return link
  }, { message: `el mail de confirmación para ${email}`, timeout: 20_000 }).toBeTruthy()
  return link!
}

export interface Jugador {
  nombre: string
  page: Page
}

/** Un jugador con su propio navegador: se registra, confirma con el link del mail y queda adentro. */
export async function nuevoJugador(browser: Browser, nombre: string): Promise<Jugador> {
  const contexto = await browser.newContext()
  const page = await contexto.newPage()
  const usuario = nombre.split(' ')[0].toLowerCase() + 'e2e'
  const email = `${usuario}@example.com`
  await page.goto('/registro')
  const form = page.getByRole('region', { name: 'Crear cuenta' })
  await form.getByLabel('Nombre y apellido').fill(nombre)
  await form.getByLabel('Usuario', { exact: true }).fill(usuario)
  await form.getByLabel('Email').fill(email)
  await form.getByLabel('Contraseña', { exact: true }).fill(CLAVE_JUGADOR)
  await form.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('region', { name: 'Revisá tu email' })).toBeVisible()

  await page.goto(await linkDeConfirmacion(email))
  await expect(page.getByText('¡Listo! Tu cuenta quedó confirmada.')).toBeVisible()
  return { nombre, page }
}

/** Mañana a las 19 en Argentina, como lo pide el campo "Día y hora" (2026-12-14T19:00). */
export function mananaALas19() {
  const manana = new Date(Date.now() + 24 * 3_600_000)
  const dia = manana.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
  return `${dia}T19:00`
}
