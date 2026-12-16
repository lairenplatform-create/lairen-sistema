import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { leerSesion } from '../../api/sesion'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

const comoDueno = () => entrarComo('TIENDA', { token: 'token-de-tienda' })
const comoOrganizador = () => entrarComo('TIENDA', { token: 'token-de-organizador', enTienda: 'ORGANIZADOR' })
const comoJuez = () => entrarComo('JUEZ', { token: 'token-de-juez' })

describe('Equipo de la tienda', () => {
  it('el dueño ve el equipo con sus roles y las invitaciones pendientes', async () => {
    comoDueno()
    renderizarEn('/admin/tienda/equipo')
    const equipo = await screen.findByRole('list', { name: 'Equipo' })
    expect(within(equipo).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(/antigua \(vos\).*Dueño · antigua/),
      expect.stringContaining('Juez · martin'),
      expect.stringContaining('Juez · sofia'),
    ])
    expect(screen.getByRole('list', { name: 'Invitaciones pendientes' })).toHaveTextContent('Organizador · tomas')
    expect(screen.getByRole('region', { name: 'Invitar al equipo' })).toBeInTheDocument()
  })

  it('el dueño invita por mail o usuario, y ve el error si no tiene cuenta', async () => {
    comoDueno()
    renderizarEn('/admin/tienda/equipo')
    const form = await screen.findByRole('region', { name: 'Invitar al equipo' })
    expect(within(form).queryByRole('combobox', { name: /^Tienda/ })).not.toBeInTheDocument() // es la suya
    const campo = within(form).getByRole('textbox', { name: /^Mail o usuario/ })

    await userEvent.type(campo, 'nadie')
    await userEvent.click(within(form).getByRole('button', { name: 'Mandar invitación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Pedile que se registre primero')

    await userEvent.clear(campo)
    await userEvent.type(campo, 'lucia@mail.com')
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Rol/ }), 'Organizador')
    await userEvent.click(within(form).getByRole('button', { name: 'Mandar invitación' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Invitamos a Lucía Díaz al equipo de Antigua como organizador')
    expect(campo).toHaveValue('')
    await waitFor(() => expect(screen.getByRole('list', { name: 'Invitaciones pendientes' })).toHaveTextContent('Organizador · lucia'))
  })

  it('el dueño cambia roles, saca gente y no puede dejar la tienda sin dueño', async () => {
    comoDueno()
    renderizarEn('/admin/tienda/equipo')
    await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Rol de antigua' }), 'Juez')
    expect(await screen.findByRole('alert')).toHaveTextContent('es el único dueño de Antigua')

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Rol de martin' }), 'Organizador')
    expect(await screen.findByRole('status')).toHaveTextContent('Martín López ahora es organizador')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Rol de martin' })).toHaveDisplayValue('Organizador'))

    await userEvent.click(screen.getByRole('button', { name: 'Sacar a sofia' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Sacar del equipo' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sofía Pérez ya no está en el equipo')
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Sacar a sofia' })).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Cancelar la invitación de tomas' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Cancelada la invitación de Tomás Ruiz')
  })

  it('el juez ve el equipo pero no lo arma, y puede dejarlo', async () => {
    comoJuez()
    renderizarEn('/admin/tienda/equipo')
    await screen.findByRole('list', { name: 'Equipo' })
    expect(screen.getByText(/El equipo lo arma el dueño/)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Invitar al equipo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox', { name: /^Rol de/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Sacar a/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Cancelar la invitación/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dejar el equipo' })).toBeInTheDocument()
  })
})

describe('Qué ve cada rol en el panel', () => {
  it('el juez no crea eventos, no carga premios ni borra, y no tiene Semanas', async () => {
    comoJuez()
    const { router } = renderizarEn('/admin/tienda/eventos')
    await screen.findByText('mar 24/11')
    expect(screen.queryByRole('region', { name: 'Nuevo evento' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Premios de/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Borrar/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Rondas de Antigua/ })).toBeInTheDocument() // el día, sí
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).queryByRole('link', { name: /Semanas/ })).not.toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /Equipo/ })).toBeInTheDocument()

    await router.navigate('/admin/tienda/semanas')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos'))
  })

  it('el organizador maneja los eventos como el dueño, pero no arma el equipo', async () => {
    comoOrganizador()
    renderizarEn('/admin/tienda/eventos')
    expect(await screen.findByRole('region', { name: 'Nuevo evento' })).toBeInTheDocument()
    expect((await screen.findAllByRole('button', { name: /^Borrar/ })).length).toBeGreaterThan(0)
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).getByRole('link', { name: /Semanas/ })).toBeInTheDocument()

    await userEvent.click(within(nav).getByRole('link', { name: /Equipo/ }))
    await screen.findByRole('list', { name: 'Equipo' })
    expect(screen.queryByRole('region', { name: 'Invitar al equipo' })).not.toBeInTheDocument()
  })
})

describe('Invitaciones en Mi cuenta', () => {
  it('el jugador acepta una invitación y la tienda aparece en su selector de modo', async () => {
    entrarComo('JUGADOR', { token: 'token-de-jugador', usuario: 'juanp', nombre: 'Juan Pérez' })
    renderizarEn('/cuenta')
    const invitaciones = await screen.findByRole('region', { name: 'Invitaciones' })
    expect(invitaciones).toHaveTextContent('Card Citadel como juez · te invitó citadel')
    expect(screen.queryByRole('combobox', { name: 'Modo' })).not.toBeInTheDocument() // un solo modo

    await userEvent.click(within(invitaciones).getByRole('button', { name: 'Aceptar la invitación de Card Citadel' }))

    expect(await screen.findByText(/Ya estás en el equipo de Card Citadel como juez/)).toBeInTheDocument()
    const selector = await screen.findByRole('combobox', { name: 'Modo' })
    expect(within(selector).getAllByRole('option').map((o) => o.textContent)).toEqual(['Jugador', 'Juez: Card Citadel'])
    expect(leerSesion()?.rol).toBe('JUGADOR') // sigue donde estaba hasta que elija
  })

  it('el jugador rechaza una invitación', async () => {
    entrarComo('JUGADOR', { token: 'token-de-jugador', usuario: 'juanp', nombre: 'Juan Pérez' })
    renderizarEn('/cuenta')
    const invitaciones = await screen.findByRole('region', { name: 'Invitaciones' })
    await userEvent.click(within(invitaciones).getByRole('button', { name: 'Rechazar la invitación de Card Citadel' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Invitaciones' })).not.toBeInTheDocument())
    expect(leerSesion()?.modos.tiendas).toEqual([])
  })
})

describe('B15 · jueces asignados por el admin', () => {
  it('el juez acepta la asignación y le aparece para llevar el evento', async () => {
    entrarComo('JUGADOR', { token: 'token-de-jugador', usuario: 'juanp', nombre: 'Juan Pérez' })
    renderizarEn('/cuenta')
    const region = await screen.findByRole('region', { name: 'Eventos para arbitrar' })
    expect(region).toHaveTextContent('el evento de Antigua en Antigua')
    await userEvent.click(within(region).getByRole('button', { name: 'Aceptar arbitrar el evento de Antigua' }))
    expect(await within(region).findByRole('link', { name: 'Llevar el evento de Antigua' })).toHaveAttribute('href', '/admin/tienda/eventos/1')
  })

  it('el admin asigna solo a quien ya es juez y lo puede sacar', async () => {
    entrarComo('ADMIN', { token: 'token-de-ejemplo', expiraEn: new Date(Date.now() + 3_600_000).toISOString() })
    renderizarEn('/admin/eventos')
    await userEvent.click((await screen.findAllByRole('button', { name: /^Jueces de / }))[0])
    const tarjeta = await screen.findByRole('region', { name: /^Jueces de / })
    const campo = within(tarjeta).getByRole('textbox', { name: 'Usuario o mail del juez' })

    await userEvent.type(campo, 'lucia')
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Asignar' }))
    expect(await within(tarjeta).findByText(/no es juez de ninguna tienda/)).toBeInTheDocument()

    await userEvent.clear(campo)
    await userEvent.type(campo, 'martin')
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Asignar' }))
    const lista = await within(tarjeta).findByRole('list', { name: 'Jueces asignados' })
    await waitFor(() => expect(lista).toHaveTextContent('Martín López · falta que acepte'))

    await userEvent.click(within(lista).getByRole('button', { name: 'Sacar a Martín López' }))
    await waitFor(() => expect(within(tarjeta).queryByText(/Martín López/)).not.toBeInTheDocument())
  })
})
