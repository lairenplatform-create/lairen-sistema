import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'
import { EVENTO_EN_CURSO, servidor, url } from '../test/servidor'
import { entrarComo } from '../test/sesiones'

describe('layout público', () => {
  it('muestra la navegación y el acceso al panel, sin atribución a TopDeck', async () => {
    renderizarEn('/')
    const [desktop, mobile] = screen.getAllByRole('navigation', { name: 'Principal' })
    for (const seccion of ['Inicio', 'En vivo', 'Eventos']) {
      expect(within(desktop).getByRole('link', { name: new RegExp(seccion, 'i') })).toBeInTheDocument()
    }
    // "Buscar" solo en la barra inferior: en desktop está el campo "Buscar jugador..."
    expect(within(desktop).queryByRole('link', { name: /buscar/i })).not.toBeInTheDocument()
    expect(within(mobile).getByRole('link', { name: /buscar/i })).toHaveAttribute('href', '/buscar')
    expect(screen.getByPlaceholderText('Buscar jugador...')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /panel admin/i })).toHaveAttribute('href', '/admin')
    expect(await screen.findByText('Servidor activo')).toBeInTheDocument()
  })

  it('el menú "Tiendas" abre las tres tiendas y marca en vivo la que está jugando', async () => {
    renderizarEn('/')
    const [boton] = screen.getAllByRole('button', { name: /tiendas/i }) // el del header (desktop)
    expect(boton).toHaveAttribute('aria-expanded', 'false')
    await userEvent.click(boton)
    expect(boton).toHaveAttribute('aria-expanded', 'true')

    const menu = screen.getByRole('navigation', { name: 'Tablas por tienda' })
    const antigua = await within(menu).findByRole('link', { name: /Antigua/ })
    expect(antigua).toHaveAttribute('href', '/tiendas/2')
    await waitFor(() => expect(antigua).toHaveTextContent('En vivo')) // el evento en curso de los datos es de Antigua
    expect(within(menu).getByRole('link', { name: /Magic Dealers/ })).not.toHaveTextContent('En vivo')
    expect(within(menu).getByRole('link', { name: /Card Citadel/ })).toHaveAttribute('href', '/tiendas/3')

    await userEvent.keyboard('{Escape}')
    expect(screen.queryByRole('navigation', { name: 'Tablas por tienda' })).not.toBeInTheDocument()
    expect(boton).toHaveFocus()
  })

  it('el menú "Tiendas" se cierra al elegir una tienda o al hacer clic afuera', async () => {
    const { router } = renderizarEn('/')
    const [boton] = screen.getAllByRole('button', { name: /tiendas/i }) // el del header (desktop)
    await userEvent.click(boton)
    const menu = screen.getByRole('navigation', { name: 'Tablas por tienda' })
    await userEvent.click(await within(menu).findByRole('link', { name: /Card Citadel/ }))
    expect(router.state.location.pathname).toBe('/tiendas/3')
    expect(screen.queryByRole('navigation', { name: 'Tablas por tienda' })).not.toBeInTheDocument()

    await userEvent.click(boton)
    expect(screen.getByRole('navigation', { name: 'Tablas por tienda' })).toBeInTheDocument()
    await userEvent.click(document.body)
    expect(screen.queryByRole('navigation', { name: 'Tablas por tienda' })).not.toBeInTheDocument()
  })

  it('la barra inferior tiene "Tiendas" a la derecha de "Inicio" y abre el mismo menú', async () => {
    renderizarEn('/')
    const barra = screen.getAllByRole('navigation', { name: 'Principal' }).at(-1)!
    // la etiqueta de cada ítem (sin el nombre del ícono)
    const items = [...barra.querySelectorAll('a, button')].map((el) => el.querySelector('.uppercase')?.textContent)
    expect(items).toEqual(['Inicio', 'Tiendas', 'En vivo', 'Eventos', 'Buscar'])

    await userEvent.click(within(barra).getByRole('button', { name: /tiendas/i }))
    const menu = screen.getByRole('navigation', { name: 'Tablas por tienda' })
    await waitFor(() => expect(within(menu).getByRole('link', { name: /Antigua/ })).toHaveTextContent('En vivo'))
  })

  it('el header mobile muestra solo el título, sin lupa', () => {
    renderizarEn('/')
    expect(screen.getAllByRole('link', { name: 'Torneo Entretienda, inicio' })).toHaveLength(2) // mobile y desktop
    expect(screen.queryByRole('link', { name: 'Buscar jugador' })).not.toBeInTheDocument()
  })

  it('el buscador del header lleva a /buscar con el texto', async () => {
    const { router } = renderizarEn('/')
    await userEvent.type(screen.getByPlaceholderText('Buscar jugador...'), 'ana{Enter}')
    expect(router.state.location.pathname).toBe('/buscar')
    expect(router.state.location.search).toBe('?q=ana')
  })

  it('el punto de "en vivo" late solo si hay un evento en curso', async () => {
    servidor.use(http.get(url('/api/eventos'), () => HttpResponse.json([EVENTO_EN_CURSO])))
    renderizarEn('/')
    await waitFor(() => expect(document.querySelector('.animate-pulse.bg-primary-container')).not.toBeNull())
  })

  it('si el back no responde lo avisa en el footer', async () => {
    servidor.use(http.get(url('/api/tiendas'), () => HttpResponse.error()))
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
    const { router } = renderizarEn('/admin/semanas')
    await userEvent.type(screen.getByLabelText('Usuario'), 'admin')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'clave')
    await userEvent.click(screen.getByRole('button', { name: /ingresar/i }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/semanas'))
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
