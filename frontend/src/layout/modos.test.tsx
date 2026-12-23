import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { actualizarModos, elegirModo, guardarSesion, leerSesion } from '../api/sesion'
import type { Modos } from '../api/tipos'
import { renderizarEn } from '../test/renderizar'
import { servidor, url } from '../test/servidor'
import { entrarComo } from '../test/sesiones'

/** Jugador, dueño de Antigua, juez de Card Citadel y admin. */
const TODOS: Modos = {
  jugador: true, admin: true,
  tiendas: [{ tiendaId: 2, tienda: 'Antigua', rol: 'DUENO' }, { tiendaId: 3, tienda: 'Card Citadel', rol: 'JUEZ' }],
}
const entrarConTodos = (modos = TODOS) => guardarSesion({
  token: 'token-de-mateo', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'mateo', nombre: 'Mateo', modos,
})

describe('una cuenta con varios modos', () => {
  it('entra como jugador y elige otro modo en Mi cuenta', async () => {
    entrarConTodos()
    const { router } = renderizarEn('/cuenta')
    await userEvent.click(await screen.findByRole('button', { name: 'Mi cuenta' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar' }))
    const selector = screen.getByRole('group', { name: 'Cambiar de modo' })
    expect(within(selector).getAllByRole('button').map((o) => o.textContent))
      .toEqual(['Jugador', 'Tienda: Antigua', 'Juez: Card Citadel', 'Admin'])
    expect(within(selector).getByRole('button', { name: 'Jugador' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(within(selector).getByRole('button', { name: 'Tienda: Antigua' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/resumen'))
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Antigua')
  })

  it('en modo tienda o juez, cada pedido dice de qué tienda', async () => {
    entrarConTodos()
    elegirModo({ rol: 'JUEZ', tienda: { id: 3, nombre: 'Card Citadel' } })
    const tiendas: (string | null)[] = []
    servidor.use(http.get(url('/api/tienda/eventos'), ({ request }) => {
      tiendas.push(request.headers.get('X-Tienda'))
      return HttpResponse.json([])
    }))
    renderizarEn('/admin/tienda/eventos')
    await waitFor(() => expect(tiendas).toContain('3'))
    expect(screen.getAllByText('Modo juez').length).toBeGreaterThan(0)
  })

  it('un link del panel abierto en modo jugador pasa al modo que hace falta', async () => {
    entrarConTodos()
    const { router } = renderizarEn('/admin/tienda/eventos')
    await waitFor(() => expect(leerSesion()?.rol).toBe('TIENDA'))
    expect(router.state.location.pathname).toBe('/admin/tienda/eventos')
    cleanup()

    renderizarEn('/admin/tiendas')
    expect(await screen.findByRole('heading', { name: 'Tiendas' })).toBeInTheDocument()
    expect(leerSesion()?.rol).toBe('ADMIN')
    cleanup()

    entrarConTodos({ ...TODOS, admin: false, tiendas: [] })
    const otra = renderizarEn('/admin/tiendas')
    await waitFor(() => expect(otra.router.state.location.pathname).toBe('/cuenta'))
  })

  it('al volver a entrar, arranca en el último modo que eligió', () => {
    entrarConTodos()
    expect(leerSesion()?.rol).toBe('JUGADOR')
    elegirModo({ rol: 'ADMIN', tienda: null })
    entrarConTodos()
    expect(leerSesion()?.rol).toBe('ADMIN')
  })

  it('si lo sacan del equipo en el que estaba, pasa a otro modo', () => {
    entrarConTodos()
    elegirModo({ rol: 'TIENDA', tienda: { id: 2, nombre: 'Antigua' } })
    actualizarModos({ usuario: 'mateo', nombre: 'Mateo', modos: { ...TODOS, tiendas: TODOS.tiendas.slice(1) } })
    expect(leerSesion()).toMatchObject({ rol: 'JUGADOR', tienda: null })
  })

  it('con un solo modo no ofrece cambiar', async () => {
    entrarComo('TIENDA')
    renderizarEn('/admin/tienda/eventos')
    expect(await screen.findByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Cambiar' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Salir/ })).toBeInTheDocument()
  })
})
