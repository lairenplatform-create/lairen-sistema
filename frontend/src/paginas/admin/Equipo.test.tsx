import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { leerSesion } from '../../api/sesion'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

const comoDueno = () => entrarComo('TIENDA', { token: 'token-de-tienda' })
const comoOrganizador = () => entrarComo('TIENDA', { token: 'token-de-organizador', enTienda: 'ORGANIZADOR' })
const comoJuez = () => entrarComo('JUEZ', { token: 'token-de-juez' })

describe('Equipo de la tienda', () => {
  const abrir = async (nombre: RegExp) => {
    const equipo = await screen.findByRole('list', { name: 'Equipo' })
    await userEvent.click(within(equipo).getByRole('button', { name: nombre }))
  }
  const quePuede = () => screen.getByRole('combobox', { name: 'Qué puede hacer' })
  const apretar = (name: string) => userEvent.click(screen.getByRole('button', { name }))

  it('el dueño ve el equipo con sus roles y a quién le falta aceptar', async () => {
    comoDueno()
    renderizarEn('/admin/tienda/equipo')
    const equipo = await screen.findByRole('list', { name: 'Equipo' })
    expect(within(equipo).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringMatching(/antigua \(vos\)Dueño/), expect.stringContaining('martinJuez'), expect.stringContaining('sofiaJuez'),
      expect.stringContaining('tomasOrganizador, falta que acepte la invitación'),
    ])
    await abrir(/antigua/) // el único dueño no se puede ir
    expect(screen.getByText(/Sos la única persona con todos los permisos/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Dejar el equipo' })).not.toBeInTheDocument()
  })

  it('el dueño invita por email: a quien tiene cuenta se le completa el usuario', async () => {
    comoDueno()
    renderizarEn('/admin/tienda/equipo')
    await userEvent.click(await screen.findByRole('link', { name: 'Sumar a alguien' }))
    const email = await screen.findByRole('textbox', { name: 'Email' })
    await apretar('Mandar invitación')
    expect(screen.getByText('Escribí un email válido.')).toBeInTheDocument()

    await userEvent.type(email, 'martin@mail.com')
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre de usuario' }), 'martin')
    expect(await screen.findByText('Ya está en el equipo.')).toBeInTheDocument()

    await userEvent.clear(email)
    await userEvent.type(email, 'lucia@mail.com')
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Nombre de usuario' })).toHaveValue('lucia'))
    await userEvent.selectOptions(quePuede(), 'Organizador')
    await apretar('Mandar invitación')
    expect(await screen.findByText('Le mandamos la invitación a lucia@mail.com.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('list', { name: 'Equipo' })).toHaveTextContent('luciaOrganizador, falta que acepte'))
  })

  it('el dueño cambia roles, saca gente y maneja las invitaciones', async () => {
    comoDueno()
    renderizarEn('/admin/tienda/equipo')
    await abrir(/martin/)
    expect(screen.getByText('martin@mail.com')).toBeInTheDocument()
    await userEvent.selectOptions(quePuede(), 'Organizador')
    expect(await screen.findByRole('status')).toHaveTextContent('Listo. martin ahora tiene el rol de organizador.')

    await userEvent.selectOptions(quePuede(), 'Dueño') // este se pregunta antes
    expect(screen.getByText(/también sacarte del equipo/)).toBeInTheDocument()
    await apretar('Cancelar')
    expect(quePuede()).toHaveDisplayValue('Organizador')

    await apretar('Sacar del equipo')
    expect(screen.getByText(/deja de poder manejar la tienda/)).toBeInTheDocument()
    await apretar('Sacar del equipo')
    expect(await screen.findByRole('status')).toHaveTextContent('Sacaste a martin del equipo.')
    await waitFor(() => expect(screen.queryByRole('button', { name: /martin/ })).not.toBeInTheDocument())

    await abrir(/tomas/)
    await apretar('Mandar de nuevo')
    expect(await screen.findByRole('status')).toHaveTextContent('Le mandamos otra vez el mail a tomas@mail.com.')
    await apretar('Cancelar invitación')
    await apretar('Cancelar invitación')
    expect(await screen.findByRole('status')).toHaveTextContent('Cancelaste la invitación de tomas.')
  })

  it('el juez ve el equipo pero no lo arma, y puede dejarlo', async () => {
    comoJuez()
    renderizarEn('/admin/tienda/equipo')
    const equipo = await screen.findByRole('list', { name: 'Equipo' })
    expect(screen.queryByRole('link', { name: 'Sumar a alguien' })).not.toBeInTheDocument()
    expect(within(equipo).getAllByRole('button')).toHaveLength(1) // la suya
    await abrir(/\(vos\)/)
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Dejar el equipo' })).toBeInTheDocument()
  })
})

describe('Qué ve cada rol en el panel', () => {
  it('el juez no crea eventos y no tiene Ligas', async () => {
    comoJuez()
    renderizarEn('/admin/tienda/eventos')
    expect(await screen.findByRole('link', { name: /En juego/ })).toBeInTheDocument() // el día, sí
    expect(screen.queryByRole('link', { name: 'Crear evento' })).not.toBeInTheDocument()
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).queryByRole('link', { name: /Ligas/ })).not.toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /Equipo/ })).toBeInTheDocument()
  })

  it('el organizador maneja los eventos como el dueño, pero no arma el equipo', async () => {
    comoOrganizador()
    renderizarEn('/admin/tienda/eventos')
    expect(await screen.findByRole('link', { name: 'Crear evento' })).toBeInTheDocument()
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).getByRole('link', { name: /Ligas/ })).toBeInTheDocument()

    await userEvent.click(within(nav).getByRole('link', { name: /Equipo/ }))
    await screen.findByRole('list', { name: 'Equipo' })
    expect(screen.queryByRole('link', { name: 'Sumar a alguien' })).not.toBeInTheDocument()
  })
})

describe('Invitaciones en Mi cuenta', () => {
  it('el jugador acepta una invitación y la tienda aparece en su selector de modo', async () => {
    entrarComo('JUGADOR', { token: 'token-de-jugador', usuario: 'juanp', nombre: 'Juan Pérez' })
    renderizarEn('/cuenta')
    const invitaciones = await screen.findByRole('region', { name: 'Invitaciones' })
    expect(invitaciones).toHaveTextContent('Card Citadel como juez · te invitó citadel')

    await userEvent.click(within(invitaciones).getByRole('button', { name: 'Aceptar la invitación de Card Citadel' }))

    expect(await screen.findByText(/Ya estás en el equipo de Card Citadel como juez/)).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Mi cuenta' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Cambiar' }))
    expect(within(screen.getByRole('group', { name: 'Cambiar de modo' })).getAllByRole('button').map((o) => o.textContent)).toEqual(['Jugador', 'Juez: Card Citadel'])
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

describe('El link de la invitación', () => {
  it('sin sesión manda a entrar; al aceptar pasa al modo juez', async () => {
    const { router } = renderizarEn('/cuenta/invitacion/11')
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    cleanup()

    entrarComo('JUGADOR', { token: 'token-de-juanp', usuario: 'juanp' })
    const otra = renderizarEn('/cuenta/invitacion/11')
    expect(await screen.findByRole('heading', { name: 'Card Citadel te invita a su equipo' })).toBeInTheDocument()
    expect(screen.getByText('Tiempo, resultados y sanciones')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Aceptar' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Ir al modo juez' }))
    await waitFor(() => expect(otra.router.state.location.pathname).toBe('/admin/tienda/eventos'))
  })

  it('se puede rechazar', async () => {
    entrarComo('JUGADOR', { token: 'token-de-juanp', usuario: 'juanp' })
    renderizarEn('/cuenta/invitacion/11')
    await userEvent.click(await screen.findByRole('button', { name: 'No, gracias' }))
    expect(await screen.findByRole('heading', { name: 'Rechazaste la invitación' })).toBeInTheDocument()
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
