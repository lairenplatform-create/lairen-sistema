import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { EventoDetalle, Partido } from '../../api/tipos'
import { DETALLE_EN_CURSO } from '../../mocks/datos'
import { cambiarMesa, relojDeHace, sinMesa } from '../../mocks/mesa'
import { renderizarEn } from '../../test/renderizar'
import { EVENTO_EN_CURSO, servidor, url } from '../../test/servidor'
import { entrarComo } from '../../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoJugador = () => entrarComo('JUGADOR', { token: 't', expiraEn: expira() })
const vidasDe = (nombre: string) => screen.getByRole('status', { name: `Vidas de ${nombre}` })

describe('Mi mesa', () => {
  it('las vidas llegan a 0, suman el game y con dos aparece Reportar resultado ya cargado', async () => {
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('heading', { name: 'Mesa 3' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Entrar a la partida' }))
    expect(screen.getByText('El juez todavía no largó el tiempo.')).toBeInTheDocument()
    expect(vidasDe('Juan Pérez')).toHaveTextContent('20')

    await userEvent.click(screen.getByRole('button', { name: 'Restar 5 vidas a Juan Pérez' }))
    await waitFor(() => expect(vidasDe('Juan Pérez')).toHaveTextContent('15'))
    await userEvent.click(screen.getByRole('button', { name: 'Sumar 1 vida a Juan Pérez' }))
    await waitFor(() => expect(vidasDe('Juan Pérez')).toHaveTextContent('16'))

    expect(screen.queryByRole('button', { name: 'Reportar resultado' })).not.toBeInTheDocument()
    for (let game = 1; game <= 2; game++) {
      for (let i = 0; i < 4; i++) {
        await userEvent.click(screen.getByRole('button', { name: 'Restar 5 vidas a Beto Rival' }))
      }
      await waitFor(() => expect(screen.getByLabelText(`${game} ${game === 1 ? 'game ganado' : 'games ganados'}`)).toBeInTheDocument())
      await waitFor(() => expect(vidasDe('Beto Rival')).toHaveTextContent('20'))
    }

    await userEvent.click(screen.getByRole('button', { name: 'Reportar resultado' }))
    const form = screen.getByRole('form', { name: 'Reportar resultado' })
    expect(within(form).getByRole('combobox', { name: 'Mis games' })).toHaveValue('2')
    await userEvent.click(within(form).getByRole('button', { name: 'Gané 2-0' }))

    const resultado = await screen.findByRole('region', { name: 'Resultado' })
    expect(resultado).toHaveTextContent('Ganaste 2-0 a Beto Rival')
    expect(resultado).toHaveTextContent('Reportó Juan Pérez')
  })

  it('se reporta a mano, no deja un 2-2 y después se puede dejar el torneo', async () => {
    comoJugador()
    renderizarEn('/mesa')
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar resultado' }))
    const form = screen.getByRole('form', { name: 'Reportar resultado' })
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Mis games' }), '2')
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Games de Beto Rival' }), '2')
    expect(within(form).getByRole('alert')).toHaveTextContent('Un 2-2 no puede ser.')
    expect(within(form).getByRole('button', { name: 'Empate 2-2' })).toBeDisabled()
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Mis games' }), '1')
    await userEvent.click(within(form).getByRole('button', { name: 'Perdí 1-2' }))
    expect(await screen.findByText('Perdiste 2-1 con Beto Rival')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Dejar el torneo' }))
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Dejar el torneo' }))
    expect(await screen.findByText('Dejaste el torneo. Seguís en el standing con lo que jugaste.')).toBeInTheDocument()
  })

  it('a 1, un game gana el match y el empate es 0-0 (B7)', async () => {
    cambiarMesa({ paraGanar: 1 })
    comoJugador()
    renderizarEn('/mesa')
    await userEvent.click(await screen.findByRole('button', { name: 'Cargar resultado' }))
    const form = screen.getByRole('form', { name: 'Reportar resultado' })
    const mios = within(form).getByRole('combobox', { name: 'Mis games' })
    expect(within(mios).getAllByRole('option').map((o) => o.textContent)).toEqual(['0', '1'])
    await userEvent.selectOptions(mios, '1')
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Games de Beto Rival' }), '1')
    expect(within(form).getByRole('alert')).toHaveTextContent('A 1, el empate es 0-0.')
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Games de Beto Rival' }), '0')
    expect(within(form).getByRole('button', { name: 'Gané 1-0' })).toBeEnabled()
  })

  it('B9: primero los 5 minutos de ver el mazo rival', async () => {
    cambiarMesa({ reloj: relojDeHace(1, { mazo: true }) })
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('timer', { name: /Ver mazo rival y sidear: quedan [34]:/ })).toBeInTheDocument()
  })

  it('B9: en el top el reloj cuenta para arriba', async () => {
    cambiarMesa({ reloj: relojDeHace(50, { top: true }) })
    comoJugador()
    renderizarEn('/mesa')
    expect(await screen.findByRole('timer', { name: /Top · sin límite: van 50:/ })).toBeInTheDocument()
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
    expect(await screen.findByRole('timer', { name: /Tiempo adicional · o 6 turnos: quedan [78]:/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Entrar a la partida' }))
    expect(screen.getByText(/Turno adicional/)).toHaveTextContent('Turno adicional 0 de 6')
    await userEvent.click(screen.getByRole('button', { name: 'Turno siguiente' }))
    await waitFor(() => expect(screen.getByText(/Turno adicional/)).toHaveTextContent('Turno adicional 1 de 6'))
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
    expect(await screen.findByText(/Esta ronda tenés bye/)).toBeInTheDocument()
  })

  it('sin sesión manda a entrar; desde mi cuenta se llega a la mesa', async () => {
    const { router } = renderizarEn('/mesa')
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    comoJugador()
    const otra = renderizarEn('/cuenta')
    await userEvent.click(await screen.findByRole('link', { name: /ir a mi partida/ }))
    await waitFor(() => expect(otra.router.state.location.pathname).toBe('/mesa'))
  })
})

describe('Vidas en vivo en la página del evento', () => {
  it('cada mesa en juego muestra las vidas de los dos', async () => {
    renderizarEn(`/eventos/${EVENTO_EN_CURSO.id}`)
    const mesa = DETALLE_EN_CURSO.rondas.at(-1)!.partidos.find((p) => p.resultado === 'EN_JUEGO')!
    expect(await screen.findByLabelText(`${mesa.jugadorA.nombre}: 7 vidas`)).toBeInTheDocument()
    expect(screen.getByLabelText(`${mesa.jugadorB!.nombre}: 12 vidas`)).toBeInTheDocument()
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
    expect(within(llaves).getAllByRole('heading').map((h) => h.textContent)).toEqual(['Cuartos', 'Semifinal', 'Final'])
    expect(within(llaves).getAllByText('Ganó')).toHaveLength(4)
    expect(within(llaves).getAllByText('Por definir')).toHaveLength(3) // el estado de la final y sus dos lugares
  })
})
