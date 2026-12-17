import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { detalleDeEvento, PREMIOS_POR_TIENDA } from '../mocks/datos'
import { renderizarEn } from '../test/renderizar'

describe('Listado de eventos', () => {
  it('lista los eventos del más reciente al más viejo', async () => {
    renderizarEn('/eventos')
    const items = within(await screen.findByRole('list', { name: 'Eventos' })).getAllByRole('listitem')
    expect(items).toHaveLength(11)
    expect(items[0]).toHaveTextContent('Card Citadel')
    expect(items[0]).toHaveTextContent('Torneo · Card Citadel semana 4')
  })

  it('cada evento lleva a su detalle', async () => {
    renderizarEn('/eventos')
    const items = within(await screen.findByRole('list', { name: 'Eventos' })).getAllByRole('listitem')
    expect(within(items.at(-1)!).getByRole('link')).toHaveAttribute('href', '/eventos/1')
  })

  it('filtra por tienda y queda en la URL', async () => {
    const { router } = renderizarEn('/eventos')
    await screen.findByRole('list', { name: 'Eventos' })
    const tiendas = screen.getByRole('group', { name: 'Tienda' })
    await userEvent.click(within(tiendas).getByRole('button', { name: /Antigua/ }))
    expect(router.state.location.search).toBe('?tienda=2')
    expect(within(tiendas).getByRole('button', { name: /Antigua/ })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Eventos' })).getAllByRole('listitem')
      .every((li) => li.textContent?.includes('Antigua'))).toBe(true))
  })

  it('en mobile los filtros son selectores desplegables', async () => {
    const { router } = renderizarEn('/eventos')
    await screen.findByRole('list', { name: 'Eventos' })
    await userEvent.click(screen.getByRole('button', { name: 'Tienda: Todas' }))
    const opciones = within(screen.getByRole('listbox', { name: 'Tienda' })).getAllByRole('option')
    // (sin el nombre del ícono de tilde de la opción elegida)
    expect(opciones.map((o) => o.textContent?.replace('check', ''))).toEqual(['Todas', 'Antigua', 'Card Citadel', 'Dragon Shop', 'Magic Dealers'])
    expect(opciones[0]).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(within(opciones[1]).getByRole('button'))
    expect(router.state.location.search).toBe('?tienda=2')
    expect(screen.queryByRole('listbox', { name: 'Tienda' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tienda: Antigua' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Estado: Todos' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox', { name: 'Estado' })).not.toBeInTheDocument()
  })

  it('filtra por estado y combina filtros', async () => {
    renderizarEn('/eventos?estado=PROXIMA')
    const lista = await screen.findByRole('list', { name: 'Eventos' })
    expect(within(lista).getByRole('listitem')).toHaveTextContent('Card Citadel')

    renderizarEn('/eventos?tienda=1&estado=PROXIMA')
    expect(await screen.findByText('No hay eventos con esos filtros')).toBeInTheDocument()
  })
})

describe('Detalle de evento', () => {
  it('un evento terminado muestra la tienda, el ganador, el standing y las mesas', async () => {
    renderizarEn('/eventos/9')
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Evento de Magic Dealers')
    const detalle = detalleDeEvento(9)!
    expect(screen.getByText('Ganador').parentElement).toHaveTextContent(detalle.standing[0].jugador.nombre)
    expect(screen.getByText(/Resultados definitivos/)).toBeInTheDocument()

    const standing = screen.getByRole('region', { name: 'Standing' })
    expect(within(within(standing).getByRole('table')).getAllByRole('row')).toHaveLength(detalle.standing.length + 1)
    expect(screen.getByRole('list', { name: `Mesas de Ronda ${detalle.rondas.length}` })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Todos los eventos/ })).toHaveAttribute('href', '/eventos')
  })

  it('un evento en curso es provisorio y lleva a En vivo', async () => {
    renderizarEn('/eventos/10')
    expect(await screen.findByText(/Resultados provisorios/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ver en vivo/ })).toHaveAttribute('href', '/en-vivo')
  })

  it('un evento próxima todavía no tiene emparejamientos', async () => {
    renderizarEn('/eventos/11')
    expect(await screen.findByText('Todavía no hay emparejamientos')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Participantes/ })).not.toBeInTheDocument()
  })

  it('un evento próxima muestra sus premios en una tarjeta', async () => {
    renderizarEn('/eventos/11') // Card Citadel: da sobres
    const premios = await screen.findByRole('region', { name: 'Premios' })
    const puestos = within(premios).getAllByRole('listitem')
    expect(puestos).toHaveLength(PREMIOS_POR_TIENDA[3].length)
    expect(puestos[0]).toHaveTextContent('1°6 sobres')
    expect(puestos[3]).toHaveTextContent('4°1 sobre')
  })

  it('en un evento terminado cada premio aparece al lado de su puesto en el standing', async () => {
    renderizarEn('/eventos/9') // Magic Dealers: da crédito
    const standing = await screen.findByRole('region', { name: 'Standing' })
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
    servidor.use(http.get(url('/api/eventos'), () => HttpResponse.json([
      { ...EVENTOS[0], id: 90, tipo: 'REGIONAL', nombre: 'Regional Buenos Aires' }, ...EVENTOS,
    ])))
    renderizarEn('/eventos')
    const [primero] = within(await screen.findByRole('list', { name: 'Eventos' })).getAllByRole('link')
    expect(primero).toHaveTextContent('Regional · Regional Buenos Aires')
    expect(primero).toHaveAttribute('href', '/eventos/90')
  })
})
