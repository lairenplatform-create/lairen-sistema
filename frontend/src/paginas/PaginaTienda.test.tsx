import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { guardarSesion } from '../api/sesion'
import { detalleDeEvento, TIENDAS } from '../mocks/datos'
import { TIENDA_NUEVA_DEL_MOCK } from '../mocks/handlers'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'

/** El dueño de Dragon Shop, una tienda que se registró sola (fuera del torneo). */
const comoDuenoDeDragon = () => guardarSesion({
  token: 'token-de-dragon', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'dragon', nombre: null,
  modos: { jugador: false, admin: false, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'DUENO' }] },
})

describe('Página de una tienda', () => {
  it('una tienda nueva muestra horarios, presentación y contacto, sin eventos todavía', async () => {
    renderizarEn('/tiendas/4')
    expect(await screen.findByRole('heading', { level: 1, name: 'Dragon Shop' })).toBeInTheDocument()
    expect(screen.getAllByText('Av. Corrientes 1234, CABA')[0]).toBeInTheDocument()
    const horarios = screen.getByRole('region', { name: 'Horarios' })
    expect(horarios).toHaveTextContent('Martes19:00 a 23:00')
    expect(horarios).toHaveTextContent('Viernesdesde las 18:30')
    expect(screen.getByRole('region', { name: 'La tienda' })).toHaveTextContent('Commander los martes')
    expect(within(screen.getByRole('region', { name: 'La tienda' })).getByRole('link', { name: 'Instagram' }))
      .toHaveAttribute('href', 'https://instagram.com/dragonshop')
    expect(await screen.findByText('No tiene eventos cargados por ahora.')).toBeInTheDocument()
  })

  it('una que no existe da "no encontrada"', async () => {
    renderizarEn('/tiendas/99')
    expect(await screen.findByRole('heading', { name: 'Página no encontrada' })).toBeInTheDocument()
  })

  it('muestra sus ligas y los torneos que ya se jugaron, con su ganador', async () => {
    renderizarEn('/tiendas/2')
    const anteriores = await screen.findByRole('region', { name: 'Anteriores' })
    expect(await within(anteriores).findByText(detalleDeEvento(7)!.standing[0].jugador.nombre)).toBeInTheDocument()
    expect(within(await screen.findByRole('region', { name: 'Ligas' })).getByRole('link', { name: /Liga de verano/ })).toHaveAttribute('href', '/ligas/1')
  })

  it('la lista de tiendas incluye las nuevas y se busca por lugar', async () => {
    renderizarEn('/tiendas')
    const lista = await screen.findByRole('list', { name: 'Tiendas' })
    expect(within(lista).getAllByRole('link')).toHaveLength(4)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar tienda o lugar' }), 'almagro')
    expect(within(lista).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/tiendas/4'])
  })
})

describe('Seguir una tienda', () => {
  it('con el botón, lo de esa tienda pasa a estar primero', async () => {
    entrarComo('JUGADOR')
    const { router } = renderizarEn('/tiendas/3')
    const estrella = await screen.findByRole('button', { name: 'Seguir tienda' })
    expect(estrella).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(estrella)
    await waitFor(() => expect(estrella).toHaveAttribute('aria-pressed', 'true'))

    await act(() => router.navigate('/tiendas'))
    const lista = await screen.findByRole('list', { name: 'Tiendas' })
    expect(within(lista).getAllByRole('link')[0]).toHaveAttribute('href', '/tiendas/3')

    await act(() => router.navigate('/eventos'))
    const suyos = await screen.findByRole('region', { name: 'De las tiendas que seguís' })
    const nombre = TIENDAS.find((t) => t.id === 3)!.nombre
    for (const e of within(suyos).getAllByRole('link')) expect(e).toHaveTextContent(nombre)
  })

  it('sin sesión el botón manda a entrar', async () => {
    renderizarEn('/tiendas/3')
    expect(await screen.findByRole('link', { name: 'Seguir tienda' })).toHaveAttribute('href', '/entrar')
  })
})

describe('Mi página', () => {
  it('el dueño cambia los horarios, los ve al lado y los ven los jugadores', async () => {
    comoDuenoDeDragon()
    renderizarEn('/admin/tienda/pagina')
    const form = await screen.findByRole('form', { name: 'Mi página' })
    const vista = screen.getByRole('complementary', { name: 'Así la ven los jugadores' })
    await userEvent.click(within(form).getByRole('button', { name: 'Sacar el horario 1' })) // el martes; queda el viernes, sin cierre
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar cambios' }))
    expect(within(form).getByText('Completá a qué hora abrís y cerrás.')).toBeInTheDocument()
    fireEvent.change(within(form).getByLabelText('Cierra'), { target: { value: '22:00' } })
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Hasta qué día' }), 'Domingo')
    expect(vista).toHaveTextContent('Viernes a domingo18:30 a 22:00')
    const web = within(form).getByRole('textbox', { name: 'Página web' })
    await userEvent.clear(web)
    await userEvent.type(web, 'dragon.com')
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Cambios guardados')

    cleanup()
    renderizarEn('/tiendas/4')
    const horarios = await screen.findByRole('region', { name: 'Horarios' })
    expect(horarios).not.toHaveTextContent('Martes')
    expect(horarios).toHaveTextContent('Viernes a domingo18:30 a 22:00')
    expect(screen.getByRole('link', { name: 'Página web' })).toHaveAttribute('href', 'https://dragon.com')
  })

  it('un organizador no la ve', async () => {
    guardarSesion({ token: 'token-de-dragon', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'orga',
      nombre: null,
      modos: { jugador: false, admin: false, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'ORGANIZADOR' }] } })
    const { router } = renderizarEn('/admin/tienda/pagina')
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/admin/tienda/pagina'))
  })
})

describe('Logo', () => {
  it('el dueño sube el logo de su tienda desde Mi página', async () => {
    comoDuenoDeDragon()
    renderizarEn('/admin/tienda/pagina')
    const archivo = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'logo.png', { type: 'image/png' })
    await userEvent.upload(await screen.findByLabelText('Elegir logo'), archivo)
    expect(await screen.findByText('Cambiar logo')).toBeInTheDocument()
    fireEvent.change(screen.getAllByLabelText('Cierra')[1], { target: { value: '23:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Cambios guardados')
  })

  it('el admin sube el logo de una tienda', async () => {
    entrarComo('ADMIN', { token: 'token-de-ejemplo' })
    renderizarEn('/admin/tiendas')
    const archivo = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], 'logo.png', { type: 'image/png' })
    await userEvent.upload(await screen.findByLabelText('Subir el logo de Dragon Shop'), archivo)
    expect(await screen.findByRole('status')).toHaveTextContent('Listo el logo de Dragon Shop')
  })
})
