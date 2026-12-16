import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { guardarSesion } from '../api/sesion'
import { TIENDA_NUEVA_DEL_MOCK } from '../mocks/handlers'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'

/** El dueño de Dragon Shop, una tienda que se registró sola (fuera del torneo). */
const comoDuenoDeDragon = () => guardarSesion({
  token: 'token-de-dragon', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'dragon', nombre: null,
  modos: { jugador: false, admin: false, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'DUENO', enTorneo: false }] },
})

describe('Página de una tienda', () => {
  it('una tienda nueva muestra horarios, presentación y contacto, sin eventos todavía', async () => {
    renderizarEn('/tiendas/4')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dragon Shop' })).toBeInTheDocument()
    expect(screen.getByText('Almagro, CABA')).toBeInTheDocument()
    const horarios = screen.getByRole('region', { name: 'Horarios' })
    expect(horarios).toHaveTextContent('Martes19:00 a 23:00')
    expect(horarios).toHaveTextContent('Viernesdesde las 18:30')
    expect(screen.getByRole('region', { name: 'La tienda' })).toHaveTextContent('Commander los martes')
    expect(within(screen.getByRole('region', { name: 'Contacto' })).getByRole('link', { name: /@dragonshop/ }))
      .toHaveAttribute('href', 'https://instagram.com/dragonshop')
    expect(await screen.findByText('No tiene eventos cargados por ahora.')).toBeInTheDocument()
  })

  it('una que no existe da "no encontrada"', async () => {
    renderizarEn('/tiendas/99')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it('el menú de tiendas suma las nuevas', async () => {
    renderizarEn('/')
    await userEvent.click((await screen.findAllByRole('button', { name: 'Tiendas' }))[0])
    const mas = await screen.findByRole('list', { name: 'Más tiendas' })
    expect(within(mas).getByRole('link', { name: /Dragon Shop/ })).toHaveAttribute('href', '/tiendas/4')
  })
})

describe('Mi página', () => {
  it('el dueño cambia los horarios y los ven los jugadores', async () => {
    comoDuenoDeDragon()
    renderizarEn('/admin/tienda/pagina')
    const form = await screen.findByRole('form', { name: 'Mi página' })
    expect(within(form).getByRole('checkbox', { name: 'Martes' })).toBeChecked()
    await userEvent.click(within(form).getByRole('checkbox', { name: 'Sábado' }))
    const hasta = within(form).getByLabelText('Sábado: hasta (opcional)')
    await userEvent.type(hasta, '2200')
    await userEvent.click(within(form).getByRole('checkbox', { name: 'Martes' }))
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Cambios guardados')

    cleanup()
    renderizarEn('/tiendas/4')
    const horarios = await screen.findByRole('region', { name: 'Horarios' })
    expect(horarios).not.toHaveTextContent('Martes')
    expect(horarios).toHaveTextContent('Sábado19:00 a 22:00')
  })

  it('un organizador no la ve', async () => {
    guardarSesion({ token: 'token-de-dragon', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'orga',
      nombre: null,
      modos: { jugador: false, admin: false, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'ORGANIZADOR', enTorneo: false }] } })
    const { router } = renderizarEn('/admin/tienda/pagina')
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/admin/tienda/pagina'))
  })
})

describe('Logo', () => {
  it('el admin sube el logo de una tienda', async () => {
    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/tiendas')
    const archivo = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'logo.png', { type: 'image/png' })
    await userEvent.upload(await screen.findByLabelText('Subir el logo de Dragon Shop'), archivo)
    expect(await screen.findByRole('status')).toHaveTextContent('Listo el logo de Dragon Shop')
  })
})
