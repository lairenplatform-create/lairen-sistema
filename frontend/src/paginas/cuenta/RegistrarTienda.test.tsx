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

  it('manda el pedido, muestra qué sigue y se puede cancelar', async () => {
    comoJugador()
    renderizarEn('/tiendas/registrar')
    const form = await llenar()
    expect(within(form).getByRole('button', { name: 'Martes' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(within(form).getByRole('button', { name: 'Enviar pedido' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Pedido enviado')
    expect(screen.getByRole('status')).toHaveTextContent('La Cueva del Goblin')
    expect(screen.getByText('Un admin la revisa')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar pedido' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sí, cancelar el pedido' }))
    expect(await screen.findByRole('button', { name: 'Enviar pedido' })).toBeInTheDocument()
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

  it('desde Mi cuenta se llega a registrar la tienda', async () => {
    comoJugador()
    renderizarEn('/cuenta')
    await userEvent.click(await screen.findByRole('link', { name: /¿Tenés una tienda\? Registrala/ }))
    expect(await screen.findByRole('button', { name: 'Enviar pedido' })).toBeInTheDocument()
  })
})

describe('Admin · Tiendas', () => {
  it('lista los pedidos y todas las tiendas', async () => {
    comoAdmin()
    renderizarEn('/admin/tiendas')
    const pedidos = await screen.findByRole('list', { name: 'Pedidos de tiendas' })
    const items = within(pedidos).getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Taberna del Mago')
    expect(items[0]).toHaveTextContent('Para revisar')
    expect(within(items[0]).getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', 'https://wa.me/5491144441111')
    expect(items[1]).toHaveTextContent('Cartas del Sur')
    expect(items[1]).toHaveTextContent('Le pediste: No encontramos el local')
    expect(within(items[1]).queryByRole('button', { name: /Aprobar/ })).not.toBeInTheDocument()

    const tiendas = await screen.findByRole('list', { name: 'Tiendas' })
    expect(within(tiendas).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(/^Antigua.*Torneo$/),
      expect.stringMatching(/^Card Citadel.*Torneo$/),
      expect.stringMatching(/^Dragon Shop.*Almagro.*Pausar$/),
      expect.stringMatching(/^Magic Dealers.*Torneo$/),
    ])
  })

  it('aprueba un pedido y la tienda aparece en la lista', async () => {
    comoAdmin()
    renderizarEn('/admin/tiendas')
    await userEvent.click(await screen.findByRole('button', { name: 'Aprobar Taberna del Mago' }))
    const dialogo = screen.getByRole('alertdialog')
    expect(dialogo).toHaveTextContent('Lucía Díaz (lucia) queda de dueño')
    expect(dialogo).toHaveTextContent('No entra al torneo Entretienda')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Aprobar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Aprobada Taberna del Mago: Lucía Díaz ya es su dueño')
    await waitFor(() => expect(screen.getByRole('list', { name: 'Tiendas' })).toHaveTextContent('Taberna del Mago'))
    expect(screen.queryByRole('button', { name: 'Aprobar Taberna del Mago' })).not.toBeInTheDocument()
  })

  it('rechaza un pedido con un motivo', async () => {
    comoAdmin()
    renderizarEn('/admin/tiendas')
    await userEvent.click(await screen.findByRole('button', { name: 'Rechazar Taberna del Mago' }))
    const form = screen.getByRole('form', { name: 'Rechazar Taberna del Mago' })
    const rechazar = within(form).getByRole('button', { name: 'Rechazar pedido' })
    expect(rechazar).toBeDisabled()
    await userEvent.type(within(form).getByRole('textbox', { name: 'Motivo' }), 'Mandanos una foto del local')
    await userEvent.click(rechazar)
    expect(await screen.findByRole('status')).toHaveTextContent('Rechazado el pedido de Taberna del Mago')
    await waitFor(() => expect(screen.getByRole('list', { name: 'Pedidos de tiendas' }))
      .toHaveTextContent('Le pediste: Mandanos una foto del local'))
  })

  it('pausa y reactiva una tienda nueva; las del torneo no se pausan', async () => {
    comoAdmin()
    renderizarEn('/admin/tiendas')
    await userEvent.click(await screen.findByRole('button', { name: 'Pausar Dragon Shop' }))
    expect(screen.queryByRole('button', { name: /^Pausar Antigua/ })).not.toBeInTheDocument()
    const dialogo = screen.getByRole('alertdialog')
    expect(dialogo).toHaveTextContent('pierde el modo tienda')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Pausar' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Pausada Dragon Shop')
    await userEvent.click(await screen.findByRole('button', { name: 'Reactivar Dragon Shop' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Reactivada Dragon Shop')
    expect(await screen.findByRole('button', { name: 'Pausar Dragon Shop' })).toBeInTheDocument()
  })
})

describe('Una tienda fuera del torneo', () => {
  it('crea sus torneos, sin semanas ni estadísticas del Entretienda', async () => {
    guardarSesion({ token: 'token-de-dragon', expiraEn: new Date(Date.now() + 3_600_000).toISOString(), usuario: 'dragon',
      nombre: null, modos: { jugador: false, admin: false, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'DUENO', enTorneo: false }] } })
    const { router } = renderizarEn('/admin/tienda/eventos')
    const nav = (await screen.findAllByRole('navigation', { name: 'Tienda' }))[0]
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual([
      expect.stringContaining('Eventos'), expect.stringContaining('Ligas'), expect.stringContaining('Mi página'), expect.stringContaining('Equipo'),
    ])
    // solo torneos: las fechas de liga son del Entretienda
    const nuevo = await screen.findByRole('region', { name: 'Nuevo evento' })
    expect(within(nuevo).queryByLabelText('Tipo')).not.toBeInTheDocument()
    await userEvent.type(within(nuevo).getByLabelText(/Día y hora/), '2026-12-20T19:00')
    await userEvent.type(within(nuevo).getByLabelText(/Cupo/), '16')
    await userEvent.click(within(nuevo).getByRole('button', { name: 'Crear torneo' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos/95'))

    await router.navigate('/admin/tienda/semanas')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/equipo'))
  })
})
