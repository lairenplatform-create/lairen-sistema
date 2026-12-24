import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { detalleDeEvento, PREMIOS_POR_TIENDA } from '../mocks/datos'
import { renderizarEn } from '../test/renderizar'

const eventosA = async () => (await screen.findAllByRole('link', { name: /semana/ })).map((a) => a.getAttribute('href'))

describe('Listado de eventos', () => {
  it('muestra los que se juegan ahora y los próximos por día, con los anotados', async () => {
    renderizarEn('/eventos')
    expect(await eventosA()).toEqual(['/eventos/10', '/eventos/11'])
    expect(screen.getByRole('region', { name: 'Martes 24 de noviembre' })).toHaveTextContent('Se juega ahora')
    expect(screen.getByRole('region', { name: 'Viernes 4 de diciembre' })).toHaveTextContent('6 de 16 anotados')
    expect(screen.queryByRole('button', { name: 'Mis eventos' })).not.toBeInTheDocument()
  })

  it('busca por tienda, y "Solo con lugar" deja afuera a los llenos y a los que ya empezaron', async () => {
    const { servidor } = await import('../test/servidor')
    const { http, HttpResponse } = await import('msw')
    const { url } = await import('../mocks/handlers')
    const { EVENTOS } = await import('../mocks/datos')
    const proxima = EVENTOS.find((e) => e.estado === 'PROXIMA')!
    servidor.use(http.get(url('/api/eventos'), ({ request }) => HttpResponse.json(
      [{ ...proxima, id: 90, anotados: 16, espera: 3 }, ...EVENTOS].filter((e) => request.url.endsWith(e.estado)))))
    renderizarEn('/eventos')
    expect(await eventosA()).toHaveLength(3)
    expect(screen.getByText('Lleno, 3 en espera')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Solo con lugar' }))
    expect(await eventosA()).toEqual(['/eventos/11'])
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar evento o tienda' }), 'antigua')
    expect(await screen.findByText('No hay eventos con esos filtros')).toBeInTheDocument()
  })

  it('un jugador ve los suyos', async () => {
    const { entrarComo } = await import('../test/sesiones')
    const { servidor } = await import('../test/servidor')
    const { http, HttpResponse } = await import('msw')
    const { url } = await import('../mocks/handlers')
    const { EVENTOS } = await import('../mocks/datos')
    entrarComo('JUGADOR')
    servidor.use(http.get(url('/api/cuenta/inscripciones'), () => HttpResponse.json([{ evento: EVENTOS[0], lugarEspera: 2, deckList: null }])))
    renderizarEn('/eventos?ver=mios')
    expect(await screen.findByText('Estás 2.º en espera')).toBeInTheDocument()
    expect(await eventosA()).toEqual(['/eventos/11'])
  })
})

describe('Detalle de evento', () => {
  it('un evento terminado muestra la tienda, el ganador, el standing y las mesas', async () => {
    renderizarEn('/eventos/9')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Magic Dealers semana 4')
    const detalle = detalleDeEvento(9)!
    expect(screen.getByText('Ganador').parentElement).toHaveTextContent(detalle.standing[0].jugador.nombre)
    expect(screen.getByText(/Resultados definitivos/)).toBeInTheDocument()

    const standing = screen.getByRole('region', { name: 'Posiciones' })
    expect(within(within(standing).getByRole('table')).getAllByRole('row')).toHaveLength(detalle.standing.length + 1)
    expect(screen.getByRole('list', { name: `Mesas de Ronda ${detalle.rondas.length}` })).toBeInTheDocument()
    // las otras rondas se piden recién al tocarlas
    await userEvent.click(screen.getByRole('tab', { name: 'Ronda 1' }))
    expect(within(await screen.findByRole('list', { name: 'Mesas de Ronda 1' })).getAllByRole('listitem')).toHaveLength(detalle.rondas[0].partidos.length)
    expect(screen.getByRole('link', { name: /Volver/ })).toHaveAttribute('href', '/eventos')
  })

  it('un evento en curso es provisorio', async () => {
    renderizarEn('/eventos/10')
    expect(await screen.findByText(/Resultados provisorios/)).toBeInTheDocument()
  })

  it('un evento próximo dice cuándo, dónde y cómo se juega', async () => {
    renderizarEn('/eventos/11')
    expect(await screen.findByRole('region', { name: 'Cuándo' })).toHaveTextContent('Viernes 4 de diciembre')
    expect((await within(screen.getByRole('region', { name: 'Dónde' })).findByRole('link', { name: 'Ver en Google Maps' })).getAttribute('href')).toContain('google.com/maps')
    expect(screen.getByRole('region', { name: 'Formato' })).toHaveTextContent('Torneo, partidos al mejor de 3. Top 8')
    expect(screen.getByRole('link', { name: 'Agregar al calendario' }).getAttribute('href')).toContain('dates=20261204T220000Z%2F20261205T020000Z')
  })

  it('un evento próxima muestra sus premios en una tarjeta', async () => {
    renderizarEn('/eventos/11') // Card Citadel: da sobres
    const premios = await screen.findByRole('region', { name: 'Premios' })
    const puestos = within(premios).getAllByRole('listitem')
    expect(puestos).toHaveLength(PREMIOS_POR_TIENDA[3].length)
    expect(puestos[0]).toHaveTextContent('1.º6 sobres')
    expect(puestos[3]).toHaveTextContent('4.º1 sobre')
  })

  it('mientras se juega también muestra los premios', async () => {
    const { servidor } = await import('../test/servidor')
    const { http, HttpResponse } = await import('msw')
    const { url } = await import('../mocks/handlers')
    const { detalleDeEvento } = await import('../mocks/datos')
    servidor.use(http.get(url('/api/eventos/:id'), () => HttpResponse.json({ ...detalleDeEvento(10)!, premios: PREMIOS_POR_TIENDA[3] })))
    renderizarEn('/eventos/10')
    expect(await screen.findByRole('region', { name: 'Posiciones' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Premios' })).toHaveTextContent('1.º6 sobres')
  })

  it('en un evento terminado cada premio aparece al lado de su puesto en el standing', async () => {
    renderizarEn('/eventos/9') // Magic Dealers: da crédito
    const standing = await screen.findByRole('region', { name: 'Posiciones' })
    const filas = within(within(standing).getByRole('table')).getAllByRole('row').slice(1)
    expect(filas[0]).toHaveTextContent('$20.000 en crédito de la tienda')
    expect(filas[3]).toHaveTextContent('$5.000 en crédito de la tienda')
    expect(filas[4]).not.toHaveTextContent('crédito')
    expect(screen.queryByRole('region', { name: 'Premios' })).not.toBeInTheDocument()
  })

  it('un evento terminado no muestra Inscribirse', async () => {
    renderizarEn('/eventos/9')
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('link', { name: /Inscribirse/ })).not.toBeInTheDocument()
  })

  it('un evento que no existe muestra el 404', async () => {
    renderizarEn('/eventos/999')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })
})

describe('Torneos y especiales (B6)', () => {
  it('muestran su tipo y nombre', async () => {
    const { servidor } = await import('../test/servidor')
    const { http, HttpResponse } = await import('msw')
    const { url } = await import('../mocks/handlers')
    const { EVENTOS } = await import('../mocks/datos')
    servidor.use(http.get(url('/api/eventos'), ({ request }) => HttpResponse.json([
      { ...EVENTOS[0], id: 90, tipo: 'REGIONAL', nombre: 'Regional Buenos Aires' }, ...EVENTOS,
    ].filter((e) => request.url.endsWith(e.estado)))))
    renderizarEn('/eventos')
    const especial = await screen.findByRole('link', { name: /Regional Buenos Aires/ })
    expect(especial).toHaveTextContent('Regional')
    expect(especial).toHaveAttribute('href', '/eventos/90')
  })
})
