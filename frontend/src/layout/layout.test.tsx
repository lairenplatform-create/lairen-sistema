import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'
import { servidor, url } from '../test/servidor'
import { entrarComo } from '../test/sesiones'

describe('layout público', () => {
  it('tiene las mismas secciones arriba y en la barra de abajo, que suma "Usuario"', async () => {
    renderizarEn('/')
    const [compu, celular] = screen.getAllByRole('navigation', { name: 'Principal' })
    const rutas = (nav: HTMLElement) => within(nav).getAllByRole('link').map((a) => a.getAttribute('href'))
    expect(rutas(compu)).toEqual(['/', '/eventos', '/ligas', '/tiendas'])
    expect(rutas(celular)).toEqual(['/', '/eventos', '/ligas', '/tiendas', '/entrar'])
    expect(screen.getByRole('link', { name: 'Buscar' })).toHaveAttribute('href', '/buscar')
    expect(screen.getByRole('link', { name: /panel admin/i })).toHaveAttribute('href', '/admin')
    expect(await screen.findByText('Servidor activo')).toBeInTheDocument()
  })

  it('con sesión muestra mi nombre y el modo, y lleva a mi cuenta o al panel', () => {
    entrarComo('JUGADOR', { nombre: 'Juan Pérez' })
    renderizarEn('/')
    expect(screen.getByRole('link', { name: 'Mi cuenta' })).toHaveTextContent('Juan PérezModo jugador')
    cleanup()
    entrarComo('TIENDA')
    renderizarEn('/')
    expect(screen.getByRole('link', { name: 'Ir al panel' })).toHaveAttribute('href', '/admin/tienda/resumen')
  })

  it('el buscador del header lleva a /buscar con el texto', async () => {
    const { router } = renderizarEn('/')
    await userEvent.type(screen.getByPlaceholderText('Buscar jugador, tienda o evento'), 'ana{Enter}')
    expect(router.state.location.pathname).toBe('/buscar')
    expect(router.state.location.search).toBe('?q=ana')
  })

  it('si el back no responde lo avisa en el footer', async () => {
    servidor.use(http.get(url('/api/tiendas/todas'), () => HttpResponse.error()))
    renderizarEn('/')
    expect(await screen.findByText('Servidor sin respuesta')).toBeInTheDocument()
  })

  it('una ruta inexistente muestra el 404 dentro del layout', () => {
    renderizarEn('/no-existe')
    expect(screen.getByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Panel admin/ })).toBeInTheDocument()
  })
})

describe('panel admin', () => {
  it('sin sesión manda al login', () => {
    const { router } = renderizarEn('/admin/eventos')
    expect(router.state.location.pathname).toBe('/admin/login')
    expect(screen.getByRole('heading', { name: 'Panel Admin' })).toBeInTheDocument()
  })

  it('el login guarda la sesión y vuelve a donde se quería entrar', async () => {
    servidor.use(http.post(url('/api/auth/login'), () =>
      HttpResponse.json({
        token: 't', tipo: 'Bearer', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'admin', nombre: null,
        modos: { jugador: false, admin: true, tiendas: [] },
      })))
    const { router } = renderizarEn('/admin/entretienda')
    await userEvent.type(screen.getByLabelText('Usuario'), 'admin')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'clave')
    await userEvent.click(screen.getByRole('button', { name: /ingresar/i }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/entretienda'))
    expect(await screen.findByRole('button', { name: /salir/i })).toBeInTheDocument()
  })

  it('credenciales incorrectas muestran el error', async () => {
    servidor.use(http.post(url('/api/auth/login'), () =>
      HttpResponse.json({ title: 'No autorizado', status: 401, detail: 'Usuario o contraseña incorrectos' }, { status: 401 })))
    renderizarEn('/admin/login')
    await userEvent.type(screen.getByLabelText('Usuario'), 'admin')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'mala')
    await userEvent.click(screen.getByRole('button', { name: /ingresar/i }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.')
  })

  it('con sesión entra al panel y "Salir" la cierra', async () => {
    entrarComo('ADMIN', { token: 't', expiraEn: new Date(Date.now() + 3_600_000).toISOString() })
    const { router } = renderizarEn('/admin')
    expect(router.state.location.pathname).toBe('/admin/eventos')
    await userEvent.click(screen.getByRole('button', { name: /salir/i }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/login'))
  })
})
