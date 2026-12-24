// Una tienda que se registra sola (B3): un jugador la pide, el admin la rechaza con un motivo, el jugador la
// corrige, el admin la aprueba y el jugador entra a su panel en modo tienda y crea su torneo.

import { expect, test } from '@playwright/test'
import { ADMIN, CLAVE_JUGADOR } from '../datos.mjs'
import { entrarAlPanel, linkDelMail, manana, nuevoJugador, pedirTienda } from './ayudas'

test('una tienda nueva: pedido, rechazo, corrección y aprobación', async ({ page: admin, browser }) => {
  const dueno = await nuevoJugador(browser, 'Gonza Medina')

  await test.step('el jugador pide su tienda', async () => {
    await pedirTienda(dueno.page, 'Goblin Games')
  })

  await test.step('el admin lo rechaza con un motivo', async () => {
    await entrarAlPanel(admin, ADMIN.usuario, ADMIN.clave)
    await admin.goto('/admin/pendientes')
    await admin.getByRole('link', { name: /Goblin Games/ }).click()
    await admin.getByRole('button', { name: 'Rechazar' }).click()
    await admin.getByRole('textbox', { name: 'Por qué lo rechazás' }).fill('Falta la ciudad')
    await admin.getByRole('button', { name: 'Rechazar' }).click()
    await expect(admin.getByRole('status')).toContainText('Pedido rechazado')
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
    await admin.getByRole('link', { name: /Goblin Games/ }).click()
    await admin.getByRole('button', { name: 'Aprobar tienda' }).click()
    await expect(admin.getByRole('status')).toContainText('Goblin Games ya aparece en la lista')
    await admin.goto('/admin/tiendas')
    await expect(admin.getByRole('list', { name: 'Tiendas' })).toContainText('Goblin Games')
  })

  await test.step('el dueño entra a su panel y crea su torneo (B6)', async () => {
    await dueno.page.context().clearCookies()
    await dueno.page.evaluate(() => localStorage.clear())
    await entrarAlPanel(dueno.page, 'gonzae2e', CLAVE_JUGADOR)
    await dueno.page.getByRole('button', { name: 'Mi cuenta' }).click()
    await dueno.page.getByRole('button', { name: 'Cambiar' }).click()
    await dueno.page.getByRole('button', { name: 'Tienda: Goblin Games' }).click()
    await expect(dueno.page).toHaveURL(/\/admin\/tienda\/resumen$/)
    await dueno.page.getByRole('link', { name: 'Crear evento' }).click()
    await dueno.page.getByLabel('Nombre (opcional)').fill('Torneo de Goblin Games')
    await dueno.page.getByLabel('Fecha', { exact: true }).fill(manana())
    await dueno.page.getByRole('button', { name: 'Publicar', exact: true }).click()
    await expect(dueno.page.getByText('Publicado. Ya se pueden anotar.')).toBeVisible()
    await expect(dueno.page.getByRole('list', { name: 'Próximos' })).toContainText('Torneo de Goblin Games')
  })
  await test.step('invita a un juez sin cuenta: la termina con el link del mail y acepta', async () => {
    await dueno.page.goto('/admin/tienda/equipo')
    await dueno.page.getByRole('link', { name: 'Sumar a alguien' }).click()
    await dueno.page.getByLabel('Email').fill('irisjuez@example.com')
    await dueno.page.getByLabel('Nombre de usuario').fill('irisjuez')
    await dueno.page.getByRole('button', { name: 'Mandar invitación' }).click()
    await expect(dueno.page.getByText('Le mandamos la invitación a irisjuez@example.com.')).toBeVisible()

    const iris = await (await browser.newContext()).newPage()
    await iris.goto(await linkDelMail('irisjuez@example.com', '/cuenta/terminar'))
    await iris.getByLabel('Contraseña', { exact: true }).fill(CLAVE_JUGADOR)
    await iris.getByRole('checkbox').check()
    await iris.getByRole('button', { name: 'Terminar mi cuenta' }).click()
    await expect(iris.getByRole('heading', { name: 'Goblin Games te invita a su equipo' })).toBeVisible()
    await iris.getByRole('button', { name: 'Aceptar' }).click()
    await iris.getByRole('button', { name: 'Ir al modo juez' }).click()
    await expect(iris).toHaveURL(/\/admin\/tienda\/eventos$/)
  })
})
