import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { EVENTOS } from '../../mocks/datos'
import { ESTADISTICAS_DE_EJEMPLO, TIENDA_DEL_MOCK } from '../../mocks/handlers'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoTienda = () => entrarComo('TIENDA', { token: 'token-de-tienda', expiraEn: expira() })
const comoAdmin = () => entrarComo('ADMIN', { token: 'token-de-ejemplo', expiraEn: expira() })

describe('Panel de una tienda', () => {
  it('entra a su propio panel, con sus secciones y sin las del admin', async () => {
    comoTienda()
    const { router } = renderizarEn('/admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/resumen'))
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining('Eventos'), expect.stringContaining('Estadísticas')]))
    expect(within(nav).queryByRole('link', { name: /Equipos|Jugadores/ })).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(TIENDA_DEL_MOCK.nombre)
  })

  it('el resumen muestra el evento en juego y lleva a sus rondas', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/resumen')
    const enJuego = EVENTOS.find((x) => x.tiendaId === TIENDA_DEL_MOCK.id && x.estado === 'EN_CURSO')!
    expect(await screen.findByText(enJuego.nombre)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ir al evento' })).toHaveAttribute('href', `/admin/tienda/eventos/${enJuego.id}`)
    expect(screen.getByRole('link', { name: 'Crear evento' })).toHaveAttribute('href', '/admin/tienda/eventos/nuevo')
  })

  it('si intenta abrir una sección del admin, vuelve a su panel', async () => {
    comoTienda()
    const { router } = renderizarEn('/admin/jugadores')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/resumen'))
  })

  it('muestra las estadísticas de la tienda', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/estadisticas')
    const resumen = await screen.findByRole('region', { name: 'Resumen' })
    // el texto incluye el nombre del ícono (en jsdom no hay fuente de íconos)
    expect(resumen).toHaveTextContent(new RegExp(`Eventos jugados \\w+${ESTADISTICAS_DE_EJEMPLO.eventosJugados}Terminados o en curso`))
    expect(resumen).toHaveTextContent(new RegExp(`Jugadores distintos \\w+${ESTADISTICAS_DE_EJEMPLO.jugadoresDistintos}`))
    expect(resumen).toHaveTextContent('6,3')
    const asistencia = screen.getByRole('list', { name: 'Asistencia' })
    expect(within(asistencia).getAllByRole('listitem')).toHaveLength(ESTADISTICAS_DE_EJEMPLO.asistencia.length)
    expect(within(asistencia).getAllByRole('listitem')[1]).toHaveTextContent('8 jugadores3 nuevos')
    const habituales = screen.getByRole('list', { name: 'Habituales' })
    const primero = ESTADISTICAS_DE_EJEMPLO.habituales[0]
    expect(within(habituales).getByRole('link', { name: primero.jugador.nombre })).toHaveAttribute('href', `/jugadores/${primero.jugador.id}`)
  })
})

describe('Admin', () => {
  it('un admin que abre el panel de tienda vuelve al suyo', async () => {
    comoAdmin()
    const { router } = renderizarEn('/admin/tienda/estadisticas')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/pendientes'))
  })
})

describe('El juez en el panel de tienda', () => {
  const comoJuez = () => entrarComo('JUEZ', { token: 'token-de-juez', expiraEn: expira() })

  it('entra al panel de su tienda', async () => {
    comoJuez()
    const { router } = renderizarEn('/admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos'))
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    await waitFor(() => expect(within(nav).getAllByRole('link').map((l) => l.textContent)).toEqual(['Mis eventos', 'En curso']))
    expect(screen.getAllByText('Modo juez').length).toBeGreaterThan(0)
  })
})
