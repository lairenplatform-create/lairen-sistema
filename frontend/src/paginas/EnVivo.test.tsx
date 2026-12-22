import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { DETALLE_EN_CURSO } from '../mocks/datos'
import { textoRecord } from '../torneo/evento'
import { renderizarEn } from '../test/renderizar'
import { EVENTO_EN_CURSO, EVENTOS, servidor, url } from '../test/servidor'

const ultimaRonda = DETALLE_EN_CURSO.rondas.at(-1)!
const conMesa = ultimaRonda.partidos.filter((p) => p.mesa !== null)
const enJuego = conMesa.filter((p) => p.resultado === 'EN_JUEGO')

describe('En vivo', () => {
  it('muestra el evento en curso con su ronda y las mesas en juego', async () => {
    renderizarEn('/en-vivo')
    expect(await screen.findByRole('heading', { level: 1, name: 'En vivo' })).toBeInTheDocument()
    expect(await screen.findByText(new RegExp(`${enJuego.length} de ${conMesa.length} mesas en juego`))).toBeInTheDocument()
    expect(screen.getAllByText(/Ronda 3/).length).toBeGreaterThan(0)
  })

  it('muestra el standing del evento con puntos, récord y la mesa de la ronda actual', async () => {
    renderizarEn('/en-vivo')
    const standing = await screen.findByRole('region', { name: 'Posiciones' })
    const filas = within(await within(standing).findByRole('table')).getAllByRole('row').slice(1)
    expect(filas).toHaveLength(DETALLE_EN_CURSO.standing.length)

    const primero = DETALLE_EN_CURSO.standing[0]
    expect(filas[0]).toHaveTextContent(primero.jugador.nombre)
    expect(filas[0]).toHaveTextContent(new RegExp(`${primero.puntos}$`))
    expect(filas[0]).toHaveTextContent(textoRecord(primero.record))
    const mesaDelPrimero = ultimaRonda.partidos.find((p) => p.jugadorA.id === primero.jugador.id || p.jugadorB?.id === primero.jugador.id)!
    expect(filas[0]).toHaveTextContent(mesaDelPrimero.mesa ? `Mesa ${mesaDelPrimero.mesa}` : 'Bye')
  })

  it('muestra las mesas de la ronda: a un partido, con ganador, en juego o bye', async () => {
    renderizarEn('/en-vivo')
    const mesas = await screen.findByRole('list', { name: 'Mesas de Ronda 3' })
    await screen.findByLabelText(/: 7 vidas/)
    const tarjetas = within(mesas).getAllByRole('article')
    expect(tarjetas).toHaveLength(ultimaRonda.partidos.length)

    const terminada = ultimaRonda.partidos.find((p) => p.resultado === 'VICTORIA' || p.resultado === 'DERROTA')
    if (terminada) {
      const tarjeta = within(mesas).getByRole('article', { name: `Mesa ${terminada.mesa}` })
      const ganador = terminada.ganadorId === terminada.jugadorA.id ? terminada.jugadorA : terminada.jugadorB!
      expect(within(tarjeta).getByText('Ganó').parentElement).toHaveTextContent(ganador.nombre)
    }
    expect(within(mesas).getAllByText('En juego')).toHaveLength(enJuego.length - 1) // la otra ya muestra las vidas
    expect(within(mesas).getByRole('article', { name: 'Bye' })).toHaveTextContent('Pasa con bye')

    // siempre a un partido: nada de games ni BO3
    expect(screen.queryByText(/BO3|game/i)).not.toBeInTheDocument()
  })

  it('se puede ver las mesas de una ronda anterior', async () => {
    renderizarEn('/en-vivo')
    await screen.findByRole('list', { name: 'Mesas de Ronda 3' })
    await userEvent.click(screen.getByRole('tab', { name: 'Ronda 1' }))
    const mesas = screen.getByRole('list', { name: 'Mesas de Ronda 1' })
    expect(within(mesas).queryByText('En juego')).not.toBeInTheDocument()
  })

  it('en el celular se alterna entre mesas y posiciones', async () => {
    renderizarEn('/en-vivo')
    await userEvent.click(await screen.findByRole('button', { name: 'Posiciones' }))
    expect(screen.getByRole('button', { name: 'Posiciones' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('region', { name: 'Mesas' }).className).toContain('hidden')
    expect(screen.getByRole('region', { name: 'Posiciones' }).className).not.toContain('hidden')
  })

  it('con dos eventos en curso se elige cuál ver', async () => {
    servidor.use(http.get(url('/api/eventos'), () => HttpResponse.json([EVENTO_EN_CURSO, { ...EVENTO_EN_CURSO, id: 9, nombre: 'Otro torneo' }])))
    const { router } = renderizarEn('/en-vivo')
    const lista = await screen.findByRole('list', { name: 'Eventos en curso' })
    await userEvent.click(within(lista).getByRole('button', { name: /Otro torneo/ }))
    expect(router.state.location.search).toBe('?evento=9')
  })

  it('sin evento en curso avisa, dice cuál es la próxima y tiene el botón "Ver eventos"', async () => {
    servidor.use(http.get(url('/api/eventos'), ({ request }) => {
      const estado = new URL(request.url).searchParams.get('estado')
      return HttpResponse.json(estado === 'EN_CURSO' ? [] : EVENTOS.filter((f) => !estado || f.estado === estado))
    }))
    renderizarEn('/en-vivo')
    expect(await screen.findByText('No hay ningún evento en curso')).toBeInTheDocument()
    expect(await screen.findByText(/El próximo es el de Card Citadel/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ver eventos/ })).toHaveAttribute('href', '/eventos')
  })
})
