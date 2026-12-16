// S8: un evento entero, de punta a punta, con el back real y una base vacía.
//
// El admin crea la semana e invita al dueño de Magic Dealers, que se registró y acepta desde su cuenta. La tienda crea el evento con top 4. Cuatro
// jugadores se registran (cada uno en su navegador), confirman con el link del mail y se anotan; a
// otros cuatro los anota la tienda. Presentes y empezar. Tres rondas suizas: Ana lleva las vidas
// desde "Mi mesa" mientras el público las ve en vivo, los jugadores reportan, el juez corrige uno y
// carga los de las mesas sin cuenta; Dani deja el torneo. Después semifinal y final, terminar, y el
// resultado en la página del evento y en la tabla general.

import { expect, test, type Page } from '@playwright/test'
import { ADMIN, CLAVE_JUGADOR, DUENO } from '../datos.mjs'
import { entrarAlPanel, mananaALas19, nuevoJugador, type Jugador } from './ayudas'

const SIN_CUENTA = ['Eze Sosa', 'Fede Ruiz', 'Gabi Paz', 'Hugo Díaz']

test('un evento completo: inscripción, suizo con vidas y reportes, top 4 y tablas', async ({ page: juez, browser }) => {
  let eventoId = ''
  let jugadores: Jugador[] = []

  await test.step('el dueño se registra y el admin crea la semana 1 y lo invita al equipo', async () => {
    const dueno = await nuevoJugador(browser, DUENO.nombre)
    await dueno.page.context().close()

    await entrarAlPanel(juez, ADMIN.usuario, ADMIN.clave)
    await juez.goto('/admin/semanas')
    const semana = juez.getByRole('region', { name: 'Nueva semana' })
    await semana.getByRole('spinbutton').fill('1')
    await semana.getByRole('button', { name: /Crear semana/ }).click()
    await expect(juez.getByText('Semana 1 creada')).toBeVisible()

    await juez.goto('/admin/usuarios')
    const invitar = juez.getByRole('region', { name: 'Invitar al equipo' })
    await invitar.getByRole('textbox', { name: /^Mail o usuario/ }).fill(DUENO.email)
    await invitar.getByRole('combobox', { name: /^Tienda/ }).selectOption('Magic Dealers')
    await invitar.getByRole('combobox', { name: /^Rol/ }).selectOption('Dueño')
    await invitar.getByRole('button', { name: 'Mandar invitación' }).click()
    await expect(juez.getByRole('status')).toContainText(DUENO.nombre)
    await juez.context().clearCookies()
    await juez.evaluate(() => localStorage.clear())
  })

  await test.step('el dueño acepta la invitación y pasa al modo tienda', async () => {
    await entrarAlPanel(juez, DUENO.usuario, CLAVE_JUGADOR)
    await expect(juez).toHaveURL(/\/cuenta$/)
    await juez.getByRole('button', { name: 'Aceptar la invitación de Magic Dealers' }).click()
    await expect(juez.getByText(/Ya estás en el equipo de Magic Dealers como dueño/)).toBeVisible()
    await juez.getByRole('combobox', { name: 'Modo' }).selectOption('Tienda: Magic Dealers')
    await expect(juez).toHaveURL(/\/admin\/tienda\/eventos$/)
  })

  await test.step('la tienda crea el evento de mañana con top 4', async () => {
    await juez.goto('/admin/tienda/eventos')
    const nueva = juez.getByRole('region', { name: 'Nuevo evento' })
    await nueva.getByLabel(/Día y hora/).fill(mananaALas19())
    await nueva.getByLabel(/Cupo/).fill('16')
    await nueva.getByLabel(/Top cut/).selectOption('Top 4')
    // B7: arranca a 1; este evento se juega al mejor de 3, el suizo y el top
    await nueva.getByLabel(/Partidas del suizo/).selectOption('Al mejor de 3')
    await nueva.getByLabel(/Partidas del top/).selectOption('Al mejor de 3')
    await nueva.getByLabel(/Formato/).fill('Constructed')
    await nueva.getByRole('button', { name: 'Crear evento' }).click()
    await expect(juez).toHaveURL(/\/admin\/tienda\/eventos\/\d+$/)
    eventoId = juez.url().split('/').at(-1)!
  })

  await test.step('cuatro jugadores se registran, confirman el mail y se anotan', async () => {
    for (const nombre of ['Ana Gómez', 'Beto López', 'Caro Núñez', 'Dani Vega']) {
      const j = await nuevoJugador(browser, nombre)
      await j.page.goto(`/eventos/${eventoId}`)
      await j.page.getByRole('button', { name: 'Anotarme' }).click()
      await expect(j.page.getByText('Estás anotado')).toBeVisible()
      jugadores.push(j)
    }
  })

  await test.step('la tienda anota a cuatro sin cuenta, marca presentes y empieza', async () => {
    await juez.goto(`/admin/tienda/eventos/${eventoId}`)
    for (const nombre of SIN_CUENTA) {
      await juez.getByPlaceholder('Buscar por nombre').fill(nombre)
      await juez.getByRole('button', { name: `Anotar a «${nombre}» como nuevo` }).click()
      await expect(juez.getByRole('list', { name: 'Anotados' })).toContainText(nombre)
    }
    await expect(juez.getByRole('list', { name: 'Anotados' }).getByRole('listitem')).toHaveCount(8)
    await juez.getByRole('button', { name: 'Todos presentes' }).click()
    await expect(juez.getByRole('button', { name: 'Empezar evento' })).toBeEnabled()
    await juez.getByRole('button', { name: 'Empezar evento' }).click()
    const dialogo = juez.getByRole('alertdialog')
    await expect(dialogo).toContainText('Juegan los 8 presentes')
    await dialogo.getByRole('button', { name: 'Empezar' }).click()
    await expect(juez.getByText(/El evento empezó/)).toBeVisible()
  })

  const rondas = `/admin/tienda/eventos/${eventoId}/rondas`

  /** El juez arma la ronda que sigue y la publica. */
  async function armarYPublicar(nombre: RegExp) {
    await juez.goto(rondas)
    await juez.getByRole('button', { name: nombre }).click()
    await expect(juez.getByRole('list', { name: 'Mesas del borrador' })).toBeVisible()
    await juez.getByRole('button', { name: 'Publicar ronda' }).click()
    await expect(juez.getByRole('button', { name: 'Publicar ronda' })).toBeHidden()
  }

  /** Cada jugador con cuenta que todavía juega reporta que ganó 2-0 (si su rival no reportó antes). */
  async function reportanLosJugadores() {
    for (const j of jugadores) {
      await j.page.goto('/mesa')
      const aMano = j.page.getByRole('button', { name: 'Reportar el resultado a mano' })
      const listo = j.page.getByRole('region', { name: 'Resultado' }).or(j.page.getByText(/tenés bye|No estás jugando|Dejaste el torneo/))
      await expect(aMano.or(listo).first()).toBeVisible()
      if (await aMano.isVisible()) {
        await aMano.click()
        const form = j.page.getByRole('form', { name: 'Reportar resultado' })
        await form.getByRole('combobox', { name: 'Mis games' }).selectOption('2')
        await form.getByRole('button', { name: 'Gané 2-0' }).click()
        await expect(j.page.getByRole('region', { name: 'Resultado' })).toContainText('Ganaste 2-0')
      }
    }
  }

  /** El juez carga las mesas que faltan (las de dos jugadores sin cuenta): gana el de la izquierda 2-0. */
  async function elJuezCargaLasQueFaltan() {
    await juez.goto(rondas)
    const publicadas = juez.getByRole('region', { name: 'Rondas publicadas' })
    await expect(juez.getByRole('region', { name: 'Qué sigue' })).toBeVisible() // que haya cargado
    const cargar = publicadas.getByRole('button', { name: /^Cargar el resultado/ })
    while (await cargar.count()) {
      await cargar.first().click()
      await publicadas.getByRole('button', { name: 'Guardar' }).click()
      await expect(publicadas.getByRole('button', { name: 'Guardar' })).toBeHidden()
    }
  }

  await test.step('ronda 1: el juez arma, revisa y publica; larga el tiempo', async () => {
    await armarYPublicar(/^Armar ronda 1$/)
    await juez.getByRole('button', { name: 'Largar el tiempo' }).click()
    await expect(juez.getByRole('timer')).toContainText('Tiempo de partida')
  })

  await test.step('ronda 1: Ana lleva las vidas y el público las ve en vivo', async () => {
    const ana = jugadores[0].page
    await ana.goto('/mesa')
    await expect(ana.getByRole('heading', { name: /^Ronda 1 · Mesa \d$/ })).toBeVisible()
    await expect(ana.getByRole('timer')).toContainText('Tiempo de partida')
    const rival = (await ana.getByRole('region', { name: /^Vidas de / }).first().getAttribute('aria-label'))!.replace('Vidas de ', '')

    await ana.getByRole('button', { name: `Restar 5 vidas a ${rival}` }).click()
    await expect(ana.getByRole('status', { name: `Vidas de ${rival}` })).toHaveText('15')

    const publico = await (await browser.newContext()).newPage()
    await publico.goto(`/eventos/${eventoId}`)
    const vivo = publico.getByRole('region', { name: 'Vidas en vivo' })
    await expect(vivo).toContainText('Ronda 1')
    await expect(vivo.getByLabel(`${rival}: 15 vidas`)).toBeVisible()

    // dos games: el rival llega a 0 dos veces
    for (let i = 0; i < 7; i++) await ana.getByRole('button', { name: `Restar 5 vidas a ${rival}` }).click()
    await expect(ana.getByLabel('2 games ganados')).toBeVisible()
    await ana.getByRole('button', { name: 'Reportar resultado' }).click()
    await ana.getByRole('form', { name: 'Reportar resultado' }).getByRole('button', { name: 'Gané 2-0' }).click()
    await expect(ana.getByRole('region', { name: 'Resultado' })).toContainText(`Ganaste 2-0 a ${rival}`)
    await expect(vivo).toContainText('Terminada') // el público ve la mesa terminada en unos segundos
    await publico.context().close()
  })

  await test.step('ronda 1: reportan los demás y el juez corrige uno y carga los que faltan', async () => {
    await reportanLosJugadores()
    await juez.goto(rondas)
    const publicadas = juez.getByRole('region', { name: 'Rondas publicadas' })
    await publicadas.getByRole('button', { name: /^Corregir el resultado/ }).first().click()
    await publicadas.getByRole('combobox', { name: 'Resultado' }).selectOption({ index: 1 }) // gana A 2-1
    await publicadas.getByRole('button', { name: 'Guardar' }).click()
    await expect(publicadas).toContainText('2-1 · reportó el juez')
    await elJuezCargaLasQueFaltan()
    await expect(juez.getByRole('button', { name: 'Armar ronda 2' })).toBeVisible()
  })

  await test.step('ronda 2: se juega y Dani deja el torneo', async () => {
    await armarYPublicar(/^Armar ronda 2$/)
    await reportanLosJugadores()
    await elJuezCargaLasQueFaltan()
    const dani = jugadores[3].page
    await dani.goto('/mesa')
    await dani.getByRole('button', { name: 'Dejar el torneo' }).click()
    await dani.getByRole('alertdialog').getByRole('button', { name: 'Dejar el torneo' }).click()
    await expect(dani.getByText('Dejaste el torneo.')).toBeVisible()
    jugadores = jugadores.filter((j) => j !== jugadores[3])
  })

  await test.step('ronda 3: con 7 jugadores hay bye y Dani no juega', async () => {
    await juez.goto(rondas)
    await juez.getByRole('button', { name: 'Armar ronda 3' }).click()
    const borrador = juez.getByRole('list', { name: 'Mesas del borrador' })
    await expect(borrador).not.toContainText('Dani Vega')
    await expect(borrador).toContainText('Bye')
    await juez.getByRole('button', { name: 'Publicar ronda' }).click()
    await reportanLosJugadores()
    await elJuezCargaLasQueFaltan()
  })

  await test.step('top 4: semifinal y final', async () => {
    await armarYPublicar(/^Armar semifinal$/i)
    await reportanLosJugadores()
    await elJuezCargaLasQueFaltan()
    await armarYPublicar(/^Armar final$/i)
    await reportanLosJugadores()
    await elJuezCargaLasQueFaltan()
  })

  let campeon = ''
  await test.step('la tienda termina el evento', async () => {
    await juez.goto(rondas)
    await juez.getByRole('button', { name: 'Terminar evento' }).click()
    const dialogo = juez.getByRole('alertdialog')
    campeon = (await dialogo.locator('strong').first().textContent())!.trim()
    await dialogo.getByRole('button', { name: 'Terminar' }).click()
    await expect(juez.getByText('El evento terminó. Ya cuenta en las tablas.')).toBeVisible()
  })

  await test.step('el resultado se ve en la página del evento y en la tabla general', async () => {
    const publico = await (await browser.newContext()).newPage()
    await publico.goto(`/eventos/${eventoId}`)
    const standing = publico.getByRole('region', { name: 'Standing' })
    await expect(standing.getByRole('row').nth(1)).toContainText(campeon)
    await expect(publico.getByRole('region', { name: 'Vidas en vivo' })).toBeHidden()
    await publico.goto('/')
    await expect(publico.getByRole('table').first()).toContainText(campeon)
  })
})
