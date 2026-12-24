import { onlineManager } from '@tanstack/react-query'
import { act, cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { EventoDetalle, Partido, Vivo } from '../../api/tipos'
import { DETALLE_EN_CURSO } from '../../mocks/datos'
import { cambiarMesa, relojDeHace, sinMesa } from '../../mocks/mesa'
import { renderizarEn } from '../../test/renderizar'
import { EVENTO_EN_CURSO, servidor, url } from '../../test/servidor'
import { entrarComo } from '../../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoJugador = () => entrarComo('JUGADOR', { token: 't', expiraEn: expira() })
const vidasDe = (nombre: string) => screen.getByRole('status', { name: `Vidas de ${nombre}` })

describe('Mi mesa', () => {
  it('las vidas llegan a 0, suman la partida, se deshace y con dos se carga el resultado', async () => {
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('heading', { name: 'Mesa 3' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Entrar a la partida' }))
    const restar = () => userEvent.click(screen.getByRole('button', { name: 'Restar 1 vida a Beto Rival' }))
    expect(screen.queryByRole('button', { name: 'Deshacer' })).not.toBeInTheDocument()
    await restar()
    await waitFor(() => expect(vidasDe('Beto Rival')).toHaveTextContent('19'))
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    await waitFor(() => expect(vidasDe('Beto Rival')).toHaveTextContent('20'))

    cleanup()
    cambiarMesa({ yo: { jugadorId: 1, nombre: 'Juan Pérez', vidas: 13, games: 1 }, rival: { jugadorId: 702, nombre: 'Beto Rival', vidas: 2, games: 0 } })
    renderizarEn('/mesa')
    await userEvent.click(await screen.findByRole('button', { name: 'Entrar a la partida' }))
    await restar(); await restar()
    expect(await screen.findByText('Beto Rival se quedó sin vidas. Quedó 2 a 0.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    await waitFor(() => expect(vidasDe('Beto Rival')).toHaveTextContent('1'))
    expect(vidasDe('Juan Pérez')).toHaveTextContent('13')
    expect(screen.getByLabelText('1 partida ganada')).toBeInTheDocument()

    await restar()
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar resultado' }))
    const resultado = await screen.findByRole('region', { name: 'Resultado' })
    expect(resultado).toHaveTextContent('Ganaste 2 a 0')
    expect(resultado).toHaveTextContent('Resultado confirmado.')
  })

  it('se carga a mano y se puede dejar el torneo', async () => {
    cambiarMesa({ puedeDrop: true })
    comoJugador()
    renderizarEn('/mesa')
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar resultado' }))
    const como = screen.getByRole('region', { name: 'Cargar resultado' })
    expect(within(como).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancelar', 'Gané 2 a 0', 'Gané 2 a 1', 'Empate 1 a 1', 'Perdí 1 a 2', 'Perdí 0 a 2'])
    await userEvent.click(within(como).getByRole('button', { name: 'Perdí 1 a 2' }))
    expect(await screen.findByRole('heading', { name: 'Perdiste 1 a 2' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Dejar el torneo' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Sí, dejarlo' }))
    expect(await screen.findByText(/Dejaste el torneo/)).toBeInTheDocument()
  })

  it('sin internet avisa, y el resultado se manda solo cuando vuelve', async () => {
    comoJugador()
    renderizarEn('/mesa')
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar resultado' }))
    try {
      act(() => onlineManager.setOnline(false))
      await userEvent.click(screen.getByRole('button', { name: 'Gané 2 a 0' }))
      expect(screen.getByText(/Sin internet/)).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Ganaste 2 a 0' })).not.toBeInTheDocument()
    } finally {
      act(() => onlineManager.setOnline(true))
    }
    expect(await screen.findByRole('heading', { name: 'Ganaste 2 a 0' })).toBeInTheDocument()
    expect(screen.queryByText(/Sin internet/)).not.toBeInTheDocument()
  })

  it('a 1 se elige Gané, Empate o Perdí; en el top no hay empate', async () => {
    cambiarMesa({ paraGanar: 1, corte: true })
    comoJugador()
    renderizarEn('/mesa')
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar resultado' }))
    expect(screen.getByRole('button', { name: 'Gané' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Empate' })).not.toBeInTheDocument()
  })

  it('B9: primero los 5 minutos de ver el mazo rival', async () => {
    cambiarMesa({ reloj: relojDeHace(1, { mazo: true }), listaRival: '4 Carta de prueba' })
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('timer', { name: /Para sidear: quedan 0[34]:/ })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Mazo rival' })).toHaveTextContent('4 cartas4 Carta de prueba')
  })

  it('B9: en el top el reloj cuenta para arriba', async () => {
    cambiarMesa({ reloj: relojDeHace(50, { top: true }) })
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('timer', { name: /sin límite: van 50:/ })).toBeInTheDocument()
  })

  it('B13: el jugador ve su sanción con el motivo', async () => {
    cambiarMesa({ sanciones: [{ id: 1, inscripcionId: 1, jugador: 'Yo', tipo: 'ADVERTENCIA', texto: 'Advertencia', motivo: 'Lenguaje', ronda: null }] })
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('region', { name: 'Mis sanciones' })).toHaveTextContent('Advertencia · Lenguaje')
  })

  it('en el tiempo adicional cuenta los turnos', async () => {
    cambiarMesa({ reloj: relojDeHace(37) })
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('timer', { name: /Tiempo adicional: quedan 0[78]:/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Entrar a la partida' }))
    expect(screen.getByText(/Turno \d de 6/)).toHaveTextContent('Turno 0 de 6')
    await userEvent.click(screen.getByRole('button', { name: 'Turno siguiente' }))
    await waitFor(() => expect(screen.getByText(/Turno \d de 6/)).toHaveTextContent('Turno 1 de 6'))
  })

  it('al cargar el resultado pide de nuevo el evento, sin esperar el minuto', async () => {
    let pedidos = 0
    servidor.events.on('request:start', ({ request }) => { if (request.url.endsWith(`/api/eventos/${EVENTO_EN_CURSO.id}`)) pedidos++ })
    comoJugador()
    renderizarEn('/mesa')
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar resultado' }))
    const antes = pedidos
    await userEvent.click(screen.getByRole('button', { name: 'Gané 2 a 0' }))
    await waitFor(() => expect(pedidos).toBeGreaterThan(antes))
    servidor.events.removeAllListeners()
  })

  it('sin mesa avisa', async () => {
    sinMesa()
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByText(/No estás jugando ningún evento ahora/)).toBeInTheDocument()
  })

  it('con bye avisa que ya ganó', async () => {
    cambiarMesa({ rival: null, enJuego: false, ganadorId: 1, gamesGanador: 2, gamesPerdedor: 0 })
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('heading', { name: 'Pase gratis' })).toBeInTheDocument()
  })

  it('sin sesión manda a entrar', async () => {
    const { router } = renderizarEn('/mesa')
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
  })
})

describe('Vidas en vivo en la página del evento', () => {
  it('cada mesa en juego muestra las vidas de los dos', async () => {
    renderizarEn(`/eventos/${EVENTO_EN_CURSO.id}`)
    const mesa = DETALLE_EN_CURSO.rondas.at(-1)!.partidos.find((p) => p.resultado === 'EN_JUEGO')!
    expect(await screen.findByLabelText(`${mesa.jugadorA.nombre}: 7 vidas`)).toBeInTheDocument()
    expect(screen.getByLabelText(`${mesa.jugadorB!.nombre}: 12 vidas`)).toBeInTheDocument()
  })

  it('se busca a un jugador en las mesas y en las posiciones, sin importar las tildes', async () => {
    renderizarEn(`/eventos/${EVENTO_EN_CURSO.id}`)
    const p = DETALLE_EN_CURSO.rondas.at(-1)!.partidos.find((x) => x.resultado === 'EN_JUEGO')!
    const nombre = p.jugadorA.nombre.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase()
    const mesas = await screen.findByRole('region', { name: 'Mesas' })
    await userEvent.type(within(mesas).getByRole('searchbox'), nombre)
    expect(within(mesas).getAllByRole('article')).toHaveLength(1)
    await userEvent.clear(within(mesas).getByRole('searchbox'))
    await userEvent.type(within(mesas).getByRole('searchbox'), `mesa ${p.mesa}`)
    expect(within(mesas).getByRole('article')).toHaveTextContent(p.jugadorA.nombre)

    const posiciones = screen.getByRole('region', { name: 'Posiciones' })
    await userEvent.type(within(posiciones).getByRole('searchbox'), nombre)
    expect(within(posiciones).getAllByRole('row')).toHaveLength(2) // el encabezado y uno
    await userEvent.type(within(posiciones).getByRole('searchbox'), 'zzz')
    expect(within(posiciones).getByText('No hay nadie con ese nombre.')).toBeInTheDocument()
  })

  it('el ganador se ve apenas termina la mesa, y si sale otra ronda pide el evento de nuevo', async () => {
    const ultima = DETALLE_EN_CURSO.rondas.at(-1)!
    const p = ultima.partidos.find((x) => x.resultado === 'EN_JUEGO')!
    const lado = (j: { id: number; nombre: string }) => ({ jugadorId: j.id, nombre: j.nombre, vidas: 5, games: 0 })
    const enVivo = (ronda: number) => {
      let pedidos = 0
      servidor.use(
        http.get(url('/api/eventos/:id'), () => { pedidos++; return HttpResponse.json(DETALLE_EN_CURSO) }),
        http.get(url('/api/eventos/:id/vivo'), () => HttpResponse.json({ eventoId: EVENTO_EN_CURSO.id, ronda, etiqueta: String(ronda), reloj: null, mesas: [
          { mesa: p.mesa, a: lado(p.jugadorA), b: lado(p.jugadorB!), enJuego: false, ganadorId: p.jugadorB!.id, gamesGanador: 1, gamesPerdedor: 0, turnoAdicional: null },
        ] } satisfies Vivo)))
      renderizarEn(`/eventos/${EVENTO_EN_CURSO.id}`)
      return () => pedidos
    }
    const mesa = () => screen.findByRole('article', { name: `Mesa ${p.mesa}` })

    enVivo(ultima.ronda)
    expect(await within(await mesa()).findByText('Ganó')).toBeInTheDocument()

    cleanup()
    const pedidos = enVivo(ultima.ronda + 1)
    await waitFor(() => expect(pedidos()).toBe(2))
    expect(within(await mesa()).queryByText('Ganó')).not.toBeInTheDocument() // es de otra ronda
  })
})

describe('Las llaves del top', () => {
  const j = (id: number) => ({ id, nombre: `J${id}` })
  const partido = (a: number, b: number, gana: number | null): Partido => ({ mesa: 1, jugadorA: j(a), jugadorB: j(b), ganadorId: gana,
    resultado: gana === null ? 'EN_JUEGO' : gana === a ? 'VICTORIA' : 'DERROTA', gamesGanador: null, gamesPerdedor: null })

  it('muestra cada ronda del top y las que faltan por definir', async () => {
    const { evento } = DETALLE_EN_CURSO
    servidor.use(http.get(url('/api/eventos/:id'), () => HttpResponse.json({ ...DETALLE_EN_CURSO, rondas: [
      { ronda: 1, etiqueta: '1', partidos: [partido(1, 2, 1)] },
      { ronda: 2, etiqueta: 'Cuartos', partidos: [partido(1, 8, 1), partido(4, 5, 5), partido(2, 7, 2), partido(3, 6, 6)] },
      { ronda: 3, etiqueta: 'Semifinal', partidos: [partido(1, 5, null), partido(2, 6, null)] },
    ] } satisfies EventoDetalle)))
    renderizarEn(`/eventos/${evento.id}`)
    const llaves = await screen.findByRole('list', { name: 'Llaves' })
    expect(within(llaves).getAllByRole('heading').map((h) => h.textContent)).toEqual(['Cuartos', 'Semifinales', 'Final'])
    expect(within(llaves).getAllByText('Ganó')).toHaveLength(4)
    expect(within(llaves).getAllByText('Por definir')).toHaveLength(3) // el estado de la final y sus dos lugares
  })
})
