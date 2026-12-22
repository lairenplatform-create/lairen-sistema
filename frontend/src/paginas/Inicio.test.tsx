import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'
import { EVENTO_EN_CURSO, EVENTOS, servidor, url } from '../test/servidor'

const PROXIMA = EVENTOS.find((e) => e.estado === 'PROXIMA')!

describe('Inicio', () => {
  it('muestra lo que está en vivo, los próximos eventos, las posiciones y las tiendas', async () => {
    renderizarEn('/')
    const enVivo = await screen.findByRole('region', { name: 'En vivo' })
    expect(within(enVivo).getByRole('link', { name: new RegExp(EVENTO_EN_CURSO.nombre) })).toHaveAttribute('href', `/eventos/${EVENTO_EN_CURSO.id}`)

    const proximos = screen.getByRole('region', { name: 'Próximos eventos' })
    expect((await within(proximos).findAllByRole('link')).map((a) => a.getAttribute('href'))).toContain(`/eventos/${PROXIMA.id}`)

    const posiciones = await screen.findByRole('region', { name: 'Posiciones de las ligas' })
    const filas = within(within(posiciones).getByRole('table', { name: 'Posiciones de Liga de verano' })).getAllByRole('row')
    expect(filas[1]).toHaveTextContent('1Lucas Ferreyra114')
    expect(within(posiciones).getByRole('link', { name: 'Ver la tabla completa' })).toHaveAttribute('href', '/ligas/1')

    const tiendas = screen.getByRole('region', { name: 'Tiendas' })
    expect(await within(tiendas).findByRole('link', { name: /Dragon Shop/ })).toHaveAttribute('href', '/tiendas/4')
    expect(document.title).toBe('Lairen La Historia')
  })

  it('sin eventos lo avisa y no muestra "En vivo"', async () => {
    servidor.use(http.get(url('/api/eventos'), () => HttpResponse.json([])))
    renderizarEn('/')
    expect(await screen.findByText('Todavía no hay eventos publicados')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'En vivo' })).not.toBeInTheDocument()
  })

  it('sin sesión invita a buscar un evento y a entrar', () => {
    renderizarEn('/')
    const mio = screen.getByRole('region', { name: 'Mi evento' })
    expect(within(mio).getByRole('heading', { name: 'No estás en ningún evento' })).toBeInTheDocument()
    expect(within(mio).getByRole('link', { name: 'Entrar' })).toHaveAttribute('href', '/entrar')
  })

  it('anotado en varios, muestra el que se juega antes', async () => {
    entrarComo('JUGADOR')
    const mia = (id: number, nombre: string, inicio: string) => ({ evento: { ...PROXIMA, id, nombre, inicio }, lugarEspera: null, deckList: null })
    servidor.use(http.get(url('/api/cuenta/inscripciones'), () =>
      HttpResponse.json([mia(71, 'Copa', '2027-03-01T20:00:00Z'), mia(70, 'Torneo del martes', '2027-02-01T20:00:00Z')])))
    renderizarEn('/')
    const mio = screen.getByRole('region', { name: 'Mi evento' })
    expect(await within(mio).findByRole('heading', { name: 'Torneo del martes' })).toBeInTheDocument()
    expect(within(mio).getByRole('link', { name: 'Ver mi evento' })).toHaveAttribute('href', '/eventos/70')
  })

  it('el carrusel pasa al siguiente y da la vuelta', async () => {
    renderizarEn('/')
    const carrusel = screen.getByRole('region', { name: 'Destacados' })
    await userEvent.click(within(carrusel).getByRole('button', { name: 'Siguiente' }))
    expect(within(carrusel).getByRole('heading', { name: 'Estadísticas de torneos' })).toBeInTheDocument()
    await userEvent.click(within(carrusel).getByRole('button', { name: 'Anterior' }))
    await userEvent.click(within(carrusel).getByRole('button', { name: 'Anterior' }))
    expect(within(carrusel).getByRole('link', { name: 'Ir a Finder' })).toHaveAttribute('href', 'https://finder.deckero.com/')
  })
})

describe('Inicio en plena partida', () => {
  it('muestra mi mesa, el rival y las vidas, y lleva a la partida', async () => {
    entrarComo('JUGADOR')
    servidor.use(http.get(url('/api/cuenta/inscripciones'), () => HttpResponse.json([{ evento: EVENTO_EN_CURSO, lugarEspera: null, deckList: null }])))
    renderizarEn('/')
    expect(await screen.findByRole('heading', { level: 1, name: 'Mesa 3' })).toBeInTheDocument()
    const mio = screen.getByRole('region', { name: 'Mi evento' })
    expect(mio).toHaveTextContent('Jugás contra Beto Rival')
    expect(within(mio).getByRole('link', { name: 'Panel de partida' })).toHaveAttribute('href', '/mesa')
  })
})
