// Una tienda que se registra sola (B3): un jugador la pide, el admin la rechaza con un motivo, el jugador la
// corrige, el admin la aprueba y el jugador entra a su panel en modo tienda, fuera del torneo Entretienda.

import { expect, test } from '@playwright/test'
import { ADMIN, CLAVE_JUGADOR } from '../datos.mjs'
import { entrarAlPanel, nuevoJugador } from './ayudas'

test('una tienda nueva: pedido, rechazo, corrección y aprobación', async ({ page: admin, browser }) => {
  const dueno = await nuevoJugador(browser, 'Gonza Medina')

  await test.step('el jugador pide su tienda', async () => {
    await dueno.page.goto('/tiendas/registrar')
    const form = dueno.page.getByRole('region', { name: 'Registrar mi tienda' })
    await form.getByLabel('Nombre de la tienda').fill('Goblin Games')
    await form.getByRole('button', { name: 'Viernes' }).click()
    await form.getByLabel('Dirección').fill('Rivadavia 5000')
    await form.getByLabel('WhatsApp').fill('+54 9 11 5555-1234')
    await form.getByRole('button', { name: 'Enviar pedido' }).click()
    await expect(dueno.page.getByText('Pedido enviado')).toBeVisible()
  })

  await test.step('el admin lo rechaza con un motivo', async () => {
    await entrarAlPanel(admin, ADMIN.usuario, ADMIN.clave)
    await admin.goto('/admin/tiendas')
    await admin.getByRole('button', { name: 'Rechazar Goblin Games' }).click()
    await admin.getByRole('textbox', { name: 'Motivo' }).fill('Falta la ciudad')
    await admin.getByRole('button', { name: 'Rechazar pedido' }).click()
    await expect(admin.getByRole('status')).toContainText('Rechazado el pedido de Goblin Games')
  })

  await test.step('el jugador ve el motivo y lo corrige', async () => {
    await dueno.page.reload()
    await expect(dueno.page.getByText('Falta la ciudad')).toBeVisible()
    await dueno.page.getByLabel('Ciudad o barrio').fill('Caballito')
    await dueno.page.getByRole('button', { name: 'Mandar de nuevo' }).click()
    await expect(dueno.page.getByText('Pedido enviado')).toBeVisible()
  })

  await test.step('el admin la aprueba', async () => {
    await admin.reload()
    await admin.getByRole('button', { name: 'Aprobar Goblin Games' }).click()
    await admin.getByRole('alertdialog').getByRole('button', { name: 'Aprobar' }).click()
    await expect(admin.getByRole('status')).toContainText('Aprobada Goblin Games')
    await expect(admin.getByRole('list', { name: 'Tiendas' })).toContainText('Goblin Games')
  })

  await test.step('el dueño entra a su panel y crea su torneo, fuera del Entretienda (B6)', async () => {
    await dueno.page.context().clearCookies()
    await dueno.page.evaluate(() => localStorage.clear())
    await entrarAlPanel(dueno.page, 'gonzae2e', CLAVE_JUGADOR)
    await dueno.page.getByRole('combobox', { name: 'Modo' }).selectOption('Tienda: Goblin Games')
    await expect(dueno.page).toHaveURL(/\/admin\/tienda\/eventos$/)
    const nuevo = dueno.page.getByRole('region', { name: 'Nuevo evento' })
    const manana = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
    await nuevo.getByLabel(/Día y hora/).fill(`${manana}T19:00`)
    await nuevo.getByLabel(/Cupo/).fill('16')
    await nuevo.getByRole('button', { name: 'Crear torneo' }).click()
    await expect(dueno.page).toHaveURL(/\/admin\/tienda\/eventos\/\d+$/)
    await expect(dueno.page.getByRole('heading', { name: 'Torneo de Goblin Games' })).toBeVisible()

    await dueno.page.goto('/admin/tienda/semanas') // las semanas siguen siendo del Entretienda
    await expect(dueno.page).toHaveURL(/\/admin\/tienda\/equipo$/)
    await expect(dueno.page.getByText(/Goblin Games no juega el torneo Entretienda/)).toBeVisible()
  })
})
