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

/** El link a esa pantalla en el último mail mandado a ese email (los mails salen en otro hilo). */
export async function linkDelMail(email: string, pantalla: string): Promise<string> {
  let link: string | undefined
  await expect.poll(() => {
    const log = readFileSync(LOG, 'utf-8')
    const desde = log.lastIndexOf(`para ${email} -`)
    link = desde < 0 ? undefined : log.slice(desde).match(new RegExp(`https?://\\S+${pantalla}\\?codigo=[\\w%-]+`))?.[0]
    return link
  }, { message: `el mail para ${email}`, timeout: 20_000 }).toBeTruthy()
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
  await form.getByRole('checkbox').check()
  await form.getByRole('button', { name: 'Crear cuenta' }).click()
  await expect(page.getByRole('region', { name: 'Revisá tu email' })).toBeVisible()

  await page.goto(await linkDelMail(email, '/cuenta/confirmar'))
  await expect(page.getByText('¡Listo! Tu email quedó confirmado.')).toBeVisible()
  return { nombre, page }
}

/** Pide una tienda desde su cuenta. */
export async function pedirTienda(page: Page, nombre: string) {
  await page.goto('/tiendas/registrar')
  const form = page.getByRole('region', { name: 'Registrar mi tienda' })
  await form.getByLabel('Nombre de la tienda').fill(nombre)
  await form.getByRole('button', { name: 'Viernes' }).click()
  await form.getByLabel('Dirección').fill('Rivadavia 5000')
  await form.getByLabel('WhatsApp').fill('+54 9 11 5555-1234')
  await form.getByRole('button', { name: 'Enviar pedido' }).click()
  await expect(page.getByText('Pedido enviado')).toBeVisible()
}

/** Mañana en Argentina, como se escribe en el campo "Fecha" (14/12/2026). La hora ya viene a las 19. */
export function manana() {
  return new Date(Date.now() + 24 * 3_600_000).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' })
}
