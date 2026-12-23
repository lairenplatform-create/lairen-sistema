import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { guardarSesion } from '../../api/sesion'
import { TIENDA_NUEVA_DEL_MOCK } from '../../mocks/handlers'
import { rechazarMiPedido } from '../../mocks/pedidos'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

const comoJugador = () => entrarComo('JUGADOR', { token: 'token-de-jugador', usuario: 'juanp', nombre: 'Juan Pérez' })
const comoAdmin = () => entrarComo('ADMIN', { token: 'token-de-ejemplo' })

/** Llena el formulario de "Registrar mi tienda". */
async function llenar(nombre = 'La Cueva del Goblin') {
  const form = await screen.findByRole('region', { name: 'Registrar mi tienda' })
  await userEvent.type(await within(form).findByRole('textbox', { name: /^Nombre de la tienda/ }), nombre)
  await userEvent.click(within(form).getByRole('button', { name: 'Viernes' }))
  await userEvent.click(within(form).getByRole('button', { name: 'Martes' }))
  await userEvent.type(within(form).getByRole('textbox', { name: /^Dirección/ }), 'Rivadavia 5000')
  await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Provincia o país/ }), 'Buenos Aires')
  await userEvent.type(within(form).getByRole('textbox', { name: /^WhatsApp/ }), '+54 9 11 1234-5678')
  await userEvent.type(within(form).getByRole('textbox', { name: /^Instagram/ }), '@cuevagoblin')
  return form
}

describe('Registrar mi tienda', () => {
  it('sin sesión, manda a entrar', async () => {
    const { router } = renderizarEn('/tiendas/registrar')
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
  })

  it('pide los datos obligatorios antes de mandar', async () => {
    comoJugador()
    renderizarEn('/tiendas/registrar')
    const form = await screen.findByRole('region', { name: 'Registrar mi tienda' })
    await userEvent.click(await within(form).findByRole('button', { name: 'Enviar pedido' }))
    expect(within(form).getByText('Poné el nombre de la tienda.')).toBeInTheDocument()
    expect(within(form).getByText('Elegí al menos un día.')).toBeInTheDocument()
    expect(within(form).getByText('Dejanos un WhatsApp para confirmar que es tuya.')).toBeInTheDocument()
  })

  it('manda el pedido, con el logo, y muestra qué sigue', async () => {
    comoJugador()
    renderizarEn('/tiendas/registrar')
    const form = await llenar()
    expect(within(form).getByRole('button', { name: 'Martes' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.upload(within(form).getByLabelText('Elegir logo'), new File(['logo'], 'logo.png', { type: 'image/png' }))
    expect(await within(form).findByLabelText('Cambiar logo')).toBeInTheDocument()
    await userEvent.click(within(form).getByRole('button', { name: 'Enviar pedido' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Pedido enviado')
    expect(screen.getByRole('status')).toHaveTextContent('La Cueva del Goblin')
    expect(screen.getByText('Un admin la revisa')).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'Ver tiendas' })).toHaveAttribute('href', '/tiendas')
  })

  it('no deja usar el nombre de una tienda que ya existe', async () => {
    comoJugador()
    renderizarEn('/tiendas/registrar')
    const form = await llenar('antigua')
    await userEvent.click(within(form).getByRole('button', { name: 'Enviar pedido' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('pedile a su dueño que te invite')
  })

  it('después de un rechazo ve el motivo y lo corrige', async () => {
    comoJugador()
    renderizarEn('/tiendas/registrar')
    await userEvent.click(within(await llenar()).getByRole('button', { name: 'Enviar pedido' }))
    await screen.findByText('Pedido enviado')

    // el admin lo rechaza, y vuelve a entrar a la página
    rechazarMiPedido('Falta el número de la calle')
    cleanup()
    renderizarEn('/tiendas/registrar')
    const form = await screen.findByRole('region', { name: 'Registrar mi tienda' })
    expect(await within(form).findByRole('alert')).toHaveTextContent('Falta el número de la calle')
    expect(within(form).getByRole('textbox', { name: /^Nombre de la tienda/ })).toHaveValue('La Cueva del Goblin')
    await userEvent.click(within(form).getByRole('button', { name: 'Mandar de nuevo' }))
    expect(await within(form).findByText('Pedido enviado')).toBeInTheDocument()
  })
})

describe('Admin · Tiendas', () => {
  it('aprueba un pedido y la tienda aparece en la lista', async () => {
    comoAdmin()
    renderizarEn('/admin/pendientes')
    const pedidos = await screen.findByRole('list', { name: 'Tiendas' })
    expect(within(pedidos).getAllByRole('listitem')).toHaveLength(1) // el rechazado no se muestra
    await userEvent.click(within(pedidos).getByRole('link', { name: /Taberna del Mago/ }))
    expect(await screen.findByRole('link', { name: 'Escribir por WhatsApp' })).toHaveAttribute('href', 'https://wa.me/5491144441111')
    await userEvent.click(screen.getByRole('button', { name: 'Aprobar tienda' }))
    expect(await screen.findByText('Taberna del Mago ya aparece en la lista. Le avisamos a lucia por mail.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Tiendas' })).not.toBeInTheDocument())
    cleanup()

    renderizarEn('/admin/tiendas')
    expect(await screen.findByRole('link', { name: /Taberna del Mago/ })).toBeInTheDocument()
  })

  it('rechaza un pedido con un motivo', async () => {
    comoAdmin()
    renderizarEn('/admin/pendientes')
    await userEvent.click(await screen.findByRole('link', { name: /Taberna del Mago/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Rechazar' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Por qué lo rechazás' }), 'Mandanos una foto del local')
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    expect(await screen.findByText('Pedido rechazado. Le avisamos a lucia por mail.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: /Taberna del Mago/ })).not.toBeInTheDocument())
  })

  it('busca una tienda, la pausa y la reactiva', async () => {
    comoAdmin()
    renderizarEn('/admin/tiendas')
    await screen.findByRole('link', { name: /Dragon Shop/ })
    await userEvent.type(screen.getByRole('searchbox'), 'dragon')
    expect(screen.getAllByRole('listitem')).toHaveLength(1)
    await userEvent.click(screen.getByRole('link', { name: /Dragon Shop/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Pausar tienda' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('no puede crear eventos')
    await userEvent.click(screen.getByRole('button', { name: 'Sí, pausarla' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Tienda pausada.')
    await userEvent.click(await screen.findByRole('button', { name: 'Reactivar tienda' }))
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Tienda activa otra vez.'))
  })
})

describe('Una tienda que se registró sola', () => {
  it('tiene el mismo panel y crea sus torneos', async () => {
    guardarSesion({ token: 'token-de-dragon', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'dragon',
      nombre: null, modos: { jugador: false, admin: false, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'DUENO' }] } })
    const { router } = renderizarEn('/admin/tienda/eventos/nuevo')
    const nav = (await screen.findAllByRole('navigation', { name: 'Tienda' }))[0]
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Resumen', expect.stringContaining('Eventos'), expect.stringContaining('Estadísticas'), expect.stringContaining('Ligas'), expect.stringContaining('Mi página'), expect.stringContaining('Equipo'),
    ])
    await userEvent.type(await screen.findByRole('textbox', { name: 'Fecha' }), `20/12/${new Date().getFullYear() + 1}`)
    await userEvent.click(screen.getByRole('button', { name: 'Publicar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos'))
  })
})
