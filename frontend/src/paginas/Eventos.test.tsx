import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { detalleDeEvento, PREMIOS_POR_TIENDA } from '../mocks/datos'
import { renderizarEn } from '../test/renderizar'

describe('Listado de eventos', () => {
  it('agrupa los eventos por semana, del más reciente al más viejo', async () => {
    renderizarEn('/eventos')
    const semanas = await screen.findAllByRole('region', { name: /^Semana \d$/ })
    expect(semanas.map((s) => s.getAttribute('aria-label'))).toEqual(['Semana 4', 'Semana 3', 'Semana 2', 'Semana 1'])
    expect(within(semanas[0]).getAllByRole('listitem')).toHaveLength(3)
  })

  it('cada evento lleva a su detalle, salvo los no jugados', async () => {
    renderizarEn('/eventos')
    const semana2 = await screen.findByRole('region', { name: 'Semana 2' })
    const items = within(semana2).getAllByRole('listitem')
    const antigua = items.find((li) => li.textContent?.includes('Antigua'))!
    expect(antigua).toHaveTextContent('No se jugó')
    expect(within(antigua).queryByRole('link')).not.toBeInTheDocument()
    const citadel = items.find((li) => li.textContent?.includes('Card Citadel'))!
    expect(within(citadel).getByRole('link')).toHaveAttribute('href', '/eventos/5')
  })

  it('filtra por tienda y queda en la URL', async () => {
    const { router } = renderizarEn('/eventos')
    await screen.findAllByRole('region', { name: /^Semana/ })
    const tiendas = screen.getByRole('group', { name: 'Tienda' })
    await userEvent.click(within(tiendas).getByRole('button', { name: /Antigua/ }))
    expect(router.state.location.search).toBe('?tienda=2')
    expect(within(tiendas).getByRole('button', { name: /Antigua/ })).toHaveAttribute('aria-pressed', 'true')
    const items = await screen.findAllByRole('listitem')
    await screen.findByText('No se jugó')
    expect(screen.getAllByRole('listitem').every((li) => li.textContent?.includes('Antigua'))).toBe(true)
    expect(items.length).toBeGreaterThan(0)
  })

  it('en mobile los filtros son selectores desplegables', async () => {
    const { router } = renderizarEn('/eventos')
    await screen.findAllByRole('region', { name: /^Semana/ })
    await userEvent.click(screen.getByRole('button', { name: 'Tienda: Todas' }))
    const opciones = within(screen.getByRole('listbox', { name: 'Tienda' })).getAllByRole('option')
    // (sin el nombre del ícono de tilde de la opción elegida)
    expect(opciones.map((o) => o.textContent?.replace('check', ''))).toEqual(['Todas', 'Magic Dealers', 'Antigua', 'Card Citadel'])
    expect(opciones[0]).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(within(opciones[2]).getByRole('button'))
    expect(router.state.location.search).toBe('?tienda=2')
    expect(screen.queryByRole('listbox', { name: 'Tienda' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Tienda: Antigua' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Estado: Todos' }))
    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('listbox', { name: 'Estado' })).not.toBeInTheDocument()
  })

  it('filtra por estado y combina filtros', async () => {
    renderizarEn('/eventos?estado=PROXIMA')
    const semanas = await screen.findAllByRole('region', { name: /^Semana/ })
    expect(semanas).toHaveLength(1)
    expect(within(semanas[0]).getByRole('listitem')).toHaveTextContent('Card Citadel')

    renderizarEn('/eventos?tienda=1&estado=NO_JUGADA')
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

  it('un evento no jugado lo explica', async () => {
    renderizarEn('/eventos/4')
    expect(await screen.findByText('Este evento no se jugó')).toBeInTheDocument()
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
  it('van en su sección, con su tipo y nombre', async () => {
    const { servidor } = await import('../test/servidor')
    const { http, HttpResponse } = await import('msw')
    const { url } = await import('../mocks/handlers')
    const { EVENTOS } = await import('../mocks/datos')
    servidor.use(http.get(url('/api/eventos'), () => HttpResponse.json([
      { ...EVENTOS[0], id: 90, semana: null, tipo: 'REGIONAL', nombre: 'Regional Buenos Aires' }, ...EVENTOS,
    ])))
    renderizarEn('/eventos')
    const seccion = await screen.findByRole('region', { name: 'Torneos y especiales' })
    expect(within(seccion).getByRole('link')).toHaveTextContent('Regional · Regional Buenos Aires')
    expect(within(seccion).getByRole('link')).toHaveAttribute('href', '/eventos/90')
  })
})
