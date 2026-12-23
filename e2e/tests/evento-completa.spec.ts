// S8: un evento entero, de punta a punta, con el back real y una base vacía.
//
// El admin invita al dueño de Magic Dealers, que se registró y acepta desde su cuenta. La tienda crea el evento con top 4. Cuatro
// jugadores se registran (cada uno en su navegador), confirman con el link del mail y se anotan; a
// otros cuatro los suma la tienda con su mail (y uno termina su cuenta con el link). Presentes y empezar. Tres rondas suizas: Ana lleva las vidas
// desde "Mi mesa" mientras el público las ve en vivo, los jugadores reportan, el juez corrige uno y
// carga los de las mesas sin cuenta; Dani deja el torneo. Después semifinal y final, terminar, y el
// resultado en la página del evento y en el perfil del campeón.

import { expect, test, type Page } from '@playwright/test'
import { ADMIN, CLAVE_JUGADOR, DUENO } from '../datos.mjs'
import { entrarAlPanel, linkDelMail, manana, nuevoJugador, type Jugador } from './ayudas'

const SIN_CUENTA = ['eze', 'fede', 'gabi', 'hugo']

test('un evento completo: inscripción, suizo con vidas y reportes, top 4 y resultado', async ({ page: juez, browser }) => {
  let eventoId = ''
  let jugadores: Jugador[] = []

  await test.step('el dueño se registra y el admin lo invita al equipo', async () => {
    const dueno = await nuevoJugador(browser, DUENO.nombre)
    await dueno.page.context().close()

    await entrarAlPanel(juez, ADMIN.usuario, ADMIN.clave)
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
    await juez.getByRole('button', { name: 'Mi cuenta' }).click()
    await juez.getByRole('button', { name: 'Cambiar' }).click()
    await juez.getByRole('button', { name: 'Tienda: Magic Dealers' }).click()
    await expect(juez).toHaveURL(/\/admin\/tienda\/resumen$/)
  })

  await test.step('la tienda crea el evento de mañana con top 4', async () => {
    await juez.goto('/admin/tienda/eventos/nuevo')
    await juez.getByLabel('Nombre (opcional)').fill('Copa de prueba')
    await juez.getByLabel('Fecha', { exact: true }).fill(manana())
    await juez.getByLabel('Corte final').selectOption('Top 4')
    // B7: arranca a 1; este evento se juega al mejor de 3. Sin listas: esta prueba no las usa
    await juez.getByLabel('Cada ronda se juega').selectOption('Al mejor de 3')
    await juez.getByRole('checkbox', { name: /Pedir lista de mazo/ }).uncheck()
    await juez.getByRole('button', { name: 'Publicar', exact: true }).click()
    await juez.getByRole('list', { name: 'Próximos' }).getByRole('link', { name: /Copa de prueba/ }).click()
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

  await test.step('la tienda suma a cuatro sin cuenta, marca presentes y empieza', async () => {
    await juez.goto(`/admin/tienda/eventos/${eventoId}`)
    for (const usuario of SIN_CUENTA) {
      await juez.getByRole('link', { name: 'Sumar a alguien' }).click()
      await juez.getByLabel('Email').fill(`${usuario}@example.com`)
      await juez.getByLabel('Nombre de usuario').fill(usuario)
      await juez.getByRole('button', { name: 'Sumar al evento' }).click()
      await expect(juez.getByText(`Sumaste a ${usuario}. Le mandamos un mail para terminar su cuenta.`)).toBeVisible()
    }
    await expect(juez.getByRole('list', { name: 'Anotados' }).getByRole('listitem')).toHaveCount(8)
    await juez.getByRole('button', { name: 'Marcar a todos presentes' }).click()
    await expect(juez.getByRole('button', { name: 'Marcar a todos presentes' })).toBeHidden()
    await juez.getByRole('button', { name: 'Empezar el evento' }).click()
    await expect(juez.getByRole('region', { name: 'Empezar' })).toContainText('¿Empezamos con 8 jugadores?')
    await juez.getByRole('button', { name: 'Armar las mesas' }).click()
    await expect(juez.getByRole('list', { name: 'Mesas del borrador' }).getByRole('listitem')).toHaveCount(4)
  })

  await test.step('uno de los sumados termina su cuenta con el link del mail', async () => {
    const eze = await (await browser.newContext()).newPage()
    await eze.goto(await linkDelMail('eze@example.com', '/cuenta/terminar'))
    await expect(eze.getByText('Magic Dealers ya cargó estos datos.')).toBeVisible()
    await eze.getByLabel('Contraseña', { exact: true }).fill(CLAVE_JUGADOR)
    await eze.getByRole('button', { name: 'Terminar mi cuenta' }).click()
    await expect(eze.getByRole('heading', { name: 'Tu cuenta está lista' })).toBeVisible()
    await eze.context().close()
  })

  const evento = `/admin/tienda/eventos/${eventoId}`
  const seguir = juez.getByRole('button', { name: /^(Armar|Pasar a|Terminar el evento)/ })

  /** El juez arma la ronda que sigue (si no la dejó armada) y la publica. */
  async function publicarRonda(n: number) {
    await juez.goto(evento)
    const borrador = juez.getByRole('list', { name: 'Mesas del borrador' })
    const armar = juez.getByRole('button', { name: `Armar la ronda ${n}` })
    await expect(borrador.or(armar)).toBeVisible()
    if (await armar.isVisible()) await armar.click()
    await juez.getByRole('button', { name: 'Publicar las mesas' }).click()
    await expect(borrador).toBeHidden()
  }

  /** Cada jugador con cuenta que todavía juega reporta que ganó 2-0 (si su rival no reportó antes). */
  async function reportanLosJugadores() {
    for (const j of jugadores) {
      await j.page.goto('/mesa')
      const aMano = j.page.getByRole('button', { name: 'Cargar resultado' })
      const listo = j.page.getByRole('region', { name: 'Resultado' }).or(j.page.getByText(/Pase gratis|No estás jugando|Dejaste el torneo|No entraste|Terminaste|Quedaste|Pasaste|Entraste al top|Ganaste/))
      await expect(aMano.or(listo).first()).toBeVisible()
      if (await aMano.isVisible()) {
        await aMano.click()
        await j.page.getByRole('button', { name: /^Gané/ }).first().click()
        await expect(aMano).toBeHidden()
      }
    }
  }

  /** El juez carga las mesas que faltan (las de dos jugadores sin cuenta): gana el primero. */
  async function elJuezCargaLasQueFaltan() {
    await juez.goto(evento)
    const mesas = juez.getByRole('list', { name: /^Mesas de la ronda/ })
    await expect(mesas).toBeVisible()
    const falta = mesas.getByRole('button', { name: /Falta el resultado/ })
    while (await falta.count()) {
      await falta.first().click()
      await juez.getByRole('group', { name: 'Resultado' }).getByRole('button').first().click()
      await expect(juez.getByRole('group', { name: 'Resultado' })).toBeHidden()
    }
    await expect(seguir).toBeVisible()
  }

  /** En las llaves, el juez toca a uno de cada partida que falta. */
  async function llavesQueFaltan() {
    await juez.goto(evento)
    const llaves = juez.getByRole('list', { name: 'Llaves', exact: true })
    await expect(llaves).toBeVisible()
    while (!(await seguir.isVisible())) {
      const van = await juez.getByRole('region', { name: 'Tiempo' }).textContent()
      const libre = llaves.locator('div:has(> button[aria-pressed="false"]):not(:has(> button[aria-pressed="true"]))')
      await libre.first().getByRole('button').first().click()
      await expect(juez.getByRole('region', { name: 'Tiempo' })).not.toHaveText(van!)
    }
  }

  await test.step('ronda 1: el juez publica y larga el tiempo', async () => {
    await publicarRonda(1)
    await juez.getByRole('button', { name: 'Largar el tiempo' }).click()
    await expect(juez.getByRole('region', { name: 'Tiempo' })).toContainText('Tiempo de partida')
  })

  await test.step('ronda 1: Ana lleva las vidas y el público las ve en vivo', async () => {
    const ana = jugadores[0].page
    await ana.goto('/mesa')
    await expect(ana.getByRole('heading', { name: /^Mesa \d$/ })).toBeVisible()
    await expect(ana.getByRole('timer')).toContainText('Ronda 1 de 3')
    await ana.getByRole('button', { name: 'Entrar a la partida' }).click()
    const rival = (await ana.getByRole('status', { name: /^Vidas de / }).first().getAttribute('aria-label'))!.replace('Vidas de ', '')

    const restar = ana.getByRole('button', { name: `Restar 1 vida a ${rival}` })
    for (let i = 0; i < 5; i++) await restar.click()
    await expect(ana.getByRole('status', { name: `Vidas de ${rival}` })).toHaveText('15')

    const publico = await (await browser.newContext()).newPage()
    await publico.goto(`/eventos/${eventoId}`)
    const vivo = publico.getByRole('region', { name: 'Mesas' })
    await expect(vivo).toContainText('Ronda 1')
    await expect(vivo.getByLabel(`${rival}: 15 vidas`)).toBeVisible()

    // dos games: el rival llega a 0 dos veces
    for (let i = 0; i < 35; i++) await restar.click()
    await expect(ana.getByText(`${rival} se quedó sin vidas. Quedó 2 a 0.`)).toBeVisible()
    await ana.getByRole('button', { name: 'Cargar resultado' }).click()
    await expect(ana.getByRole('region', { name: 'Resultado' })).toContainText('Ganaste 2 a 0')
    await expect(vivo).toContainText(/Terminada|Ganó/) // el público ve la mesa terminada en unos segundos
    await publico.context().close()
  })

  await test.step('ronda 1: reportan los demás y el juez corrige uno y carga los que faltan', async () => {
    await reportanLosJugadores()
    await juez.goto(evento)
    await juez.getByRole('list', { name: /^Mesas de la ronda/ }).getByRole('button').first().click()
    await juez.getByRole('group', { name: 'Resultado' }).getByRole('button', { name: 'Empate' }).click()
    await expect(juez.getByRole('list', { name: /^Mesas de la ronda/ })).toContainText('Empate')
    await elJuezCargaLasQueFaltan()
    await expect(juez.getByRole('button', { name: 'Armar la ronda 2' })).toBeVisible()
  })

  await test.step('ronda 2: se juega y Dani deja el torneo', async () => {
    await publicarRonda(2)
    await reportanLosJugadores()
    await elJuezCargaLasQueFaltan()
    const dani = jugadores[3].page
    await dani.goto('/mesa')
    await dani.getByRole('button', { name: 'Dejar el torneo' }).click()
    await dani.getByRole('alertdialog').getByRole('button', { name: 'Sí, dejarlo' }).click()
    await expect(dani.getByText(/Dejaste el torneo\./)).toBeVisible()
    jugadores = jugadores.filter((j) => j !== jugadores[3])
  })

  await test.step('ronda 3: con 7 jugadores hay bye y Dani no juega', async () => {
    await juez.goto(evento)
    await juez.getByRole('button', { name: 'Armar la ronda 3' }).click()
    const borrador = juez.getByRole('list', { name: 'Mesas del borrador' })
    await expect(borrador).not.toContainText('Dani Vega')
    await expect(borrador).toContainText('Libre')
    await juez.getByRole('button', { name: 'Publicar las mesas' }).click()
    await reportanLosJugadores()
    await elJuezCargaLasQueFaltan()
  })

  await test.step('top 4: semifinal y final', async () => {
    await juez.getByRole('button', { name: 'Armar el corte final' }).click()
    await expect(juez.getByRole('list', { name: 'Entran' }).getByRole('listitem')).toHaveCount(4)
    await juez.getByRole('button', { name: 'Publicar las llaves' }).click()
    await expect(juez.getByRole('list', { name: 'Llaves', exact: true })).toBeVisible()
    await reportanLosJugadores()
    await llavesQueFaltan()
    await juez.getByRole('button', { name: 'Pasar a la final' }).click()
    await expect(juez.getByRole('region', { name: 'Tiempo' })).toContainText('Final')
    await reportanLosJugadores()
    await llavesQueFaltan()
  })

  let campeon = ''
  await test.step('la tienda termina el evento', async () => {
    await juez.getByRole('button', { name: 'Terminar el evento' }).click()
    const gano = juez.getByRole('region', { name: 'Ganó' }).locator('strong span').last()
    await expect(gano).toBeVisible()
    campeon = (await gano.textContent())!.trim()
  })

  // B19: la tabla general es la de un Entretienda que arma el admin con ligas; este torneo no está en ninguna
  await test.step('el resultado se ve en la página del evento y en el perfil del campeón', async () => {
    const publico = await (await browser.newContext()).newPage()
    await publico.goto(`/eventos/${eventoId}`)
    const standing = publico.getByRole('region', { name: 'Posiciones' })
    await expect(standing.getByRole('row').nth(1)).toContainText(campeon)
    await expect(publico.getByRole('list', { name: 'Llaves' })).toContainText(campeon)
    await standing.getByRole('link', { name: campeon }).first().click()
    await expect(publico.getByRole('heading', { level: 1 })).toContainText(campeon)
  })
})
