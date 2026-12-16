import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos'))
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining('Eventos'), expect.stringContaining('Semanas'), expect.stringContaining('Estadísticas')]))
    expect(within(nav).queryByRole('link', { name: /Equipos|Jugadores/ })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`Eventos de ${TIENDA_DEL_MOCK.nombre}`)
  })

  it('si intenta abrir una sección del admin, vuelve a su panel', async () => {
    comoTienda()
    const { router } = renderizarEn('/admin/usuarios')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos'))
  })

  it('lista solo sus eventos, sin filtro por tienda', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    await waitFor(() => expect(within(lista).getAllByRole('listitem'))
      .toHaveLength(EVENTOS.filter((f) => f.tiendaId === TIENDA_DEL_MOCK.id).length))
    expect(within(lista).queryByRole('group', { name: 'Filtrar por tienda' })).not.toBeInTheDocument()
  })

  it('con la semana cerrada no puede borrar: lo dice el back', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    const vieja = EVENTOS.find((f) => f.tiendaId === TIENDA_DEL_MOCK.id && f.semana !== null && f.semana < 3)!
    await userEvent.click(await within(lista).findByRole('button', { name: `Borrar ${vieja.tienda} semana ${vieja.semana}` }))
    const dialogo = screen.getByRole('alertdialog')
    expect(dialogo).toHaveTextContent('solo lo puede borrar el admin')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Borrar evento' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('ya cerró')
  })

  it('carga los premios de un evento suyo', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    // la de la semana 4 (en curso), que tiene un evento jugado anterior (la de la semana 3)
    const f = EVENTOS.find((x) => x.tiendaId === TIENDA_DEL_MOCK.id && x.estado === 'EN_CURSO')!
    await userEvent.click(await within(lista).findByRole('button', { name: `Premios de ${f.tienda} semana ${f.semana}` }))

    const editor = screen.getByRole('dialog', { name: 'Premios del evento' })
    // Antigua todavía no cargó premios: arranca con los puestos 1 a 4 vacíos
    const puestos = await within(editor).findAllByRole('textbox')
    expect(puestos).toHaveLength(4)
    await userEvent.type(within(editor).getByLabelText('Premio del puesto 1'), '$15.000 en crédito')
    await userEvent.type(within(editor).getByLabelText('Premio del puesto 2'), '3 sobres')
    // B11: el cuarto premio va del 4 al 8
    fireEvent.change(within(editor).getByLabelText('Hasta el puesto, premio 4'), { target: { value: '8' } })
    await userEvent.type(within(editor).getByLabelText('Premio del puesto 4 al 8'), 'Playmat')
    await userEvent.click(within(editor).getByRole('button', { name: 'Agregar premio' }))
    expect(within(editor).getByLabelText('Premio del puesto 9')).toBeInTheDocument()

    // el evento anterior de Antigua tampoco tiene premios
    await userEvent.click(within(editor).getByRole('button', { name: /Copiar del evento anterior/ }))
    expect(await within(editor).findByText(/no tenía premios/)).toBeInTheDocument()

    await userEvent.click(within(editor).getByRole('button', { name: 'Guardar premios' }))
    expect(await screen.findByText(/Premios guardados/)).toHaveTextContent(`Premios guardados: ${f.tienda}, semana ${f.semana} (3 premios)`)
  })

  it('en Semanas marca como no jugada una semana pendiente', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/semanas')
    const semanas = await screen.findByRole('list', { name: 'Semanas' })
    // en los datos de ejemplo Antigua no tiene evento en la semana 1
    const pendiente = within(semanas).getAllByRole('listitem').find((li) => li.textContent?.startsWith('Semana 1'))!
    expect(pendiente).toHaveTextContent('Pendiente')
    await userEvent.click(within(pendiente).getByRole('button', { name: 'No se jugó' }))
    const dialogo = screen.getByRole('alertdialog', { name: '¿Marcar como no jugada?' })
    expect(dialogo).toHaveTextContent('Antigua no hizo su evento en la semana 1')
    expect(dialogo).toHaveTextContent('Si lo vas a recuperar otra semana, no lo marques')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Marcar no jugada' }))
    expect(await screen.findByText(/quedó como no jugada/)).toHaveTextContent('La semana 1 quedó como no jugada')
  })

  it('muestra las estadísticas de la tienda', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/estadisticas')
    const resumen = await screen.findByRole('region', { name: 'Resumen' })
    // el texto incluye el nombre del ícono (en jsdom no hay fuente de íconos)
    expect(resumen).toHaveTextContent(new RegExp(`Eventos jugados \\w+${ESTADISTICAS_DE_EJEMPLO.eventosJugados}1 no jugado`))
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

describe('Admin · Equipos', () => {
  it('lista los equipos por tienda, con el rol de cada uno y las invitaciones pendientes', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const antigua = await screen.findByRole('region', { name: 'Antigua' })
    const equipo = await within(antigua).findByRole('list', { name: 'Equipo de Antigua' })
    expect(within(equipo).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      expect.stringContaining('Dueño · antigua'),
      expect.stringContaining('Juez · martin'),
      expect.stringContaining('Juez · sofia · cuenta de jugador'),
    ])
    // una cuenta de jugador no la maneja el admin
    expect(within(antigua).queryByRole('button', { name: 'Borrar sofia' })).not.toBeInTheDocument()
    expect(within(antigua).getByRole('button', { name: 'Borrar martin' })).toBeInTheDocument()
    const pendientes = await within(antigua).findByRole('list', { name: 'Invitaciones pendientes' })
    expect(pendientes).toHaveTextContent('Organizador · tomas · la mandó antigua')
  })

  it('invita a alguien al equipo de cualquier tienda', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const form = await screen.findByRole('region', { name: 'Invitar al equipo' })
    await within(form).findByRole('option', { name: 'Magic Dealers' })
    const mandar = within(form).getByRole('button', { name: 'Mandar invitación' })
    await userEvent.type(within(form).getByRole('textbox', { name: /^Mail o usuario/ }), 'lucia@mail.com')
    expect(mandar).toBeDisabled() // falta la tienda
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Tienda/ }), 'Magic Dealers')
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Rol/ }), 'Dueño')
    expect(within(form).getByText(/único que arma el equipo/)).toBeInTheDocument()
    await userEvent.click(mandar)
    expect(await screen.findByRole('status')).toHaveTextContent('Invitamos a Lucía Díaz al equipo de Magic Dealers como dueño')
    const dealers = screen.getByRole('region', { name: 'Magic Dealers' })
    expect(await within(dealers).findByRole('list', { name: 'Invitaciones pendientes' })).toHaveTextContent('Dueño · lucia')
  })

  it('no invita a quien no tiene cuenta, y cancela una invitación', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const form = await screen.findByRole('region', { name: 'Invitar al equipo' })
    await within(form).findByRole('option', { name: 'Antigua' })
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Tienda/ }), 'Antigua')
    await userEvent.type(within(form).getByRole('textbox', { name: /^Mail o usuario/ }), 'nadie@mail.com')
    await userEvent.click(within(form).getByRole('button', { name: 'Mandar invitación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Pedile que se registre primero')

    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar la invitación de tomas' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Cancelada la invitación de Tomás Ruiz')
    const antigua = screen.getByRole('region', { name: 'Antigua' })
    await waitFor(() => expect(within(antigua).queryByRole('list', { name: 'Invitaciones pendientes' })).not.toBeInTheDocument())
  })

  it('cambia la contraseña y borra una cuenta', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const lista = await screen.findByRole('region', { name: 'Equipos por tienda' })
    await userEvent.click(await within(lista).findByRole('button', { name: 'Cambiar la contraseña de antigua' }))
    const guardar = within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Un momento…' })
    expect(guardar).toBeDisabled() // hasta que tenga 8 caracteres
    await userEvent.type(screen.getByLabelText('Nueva contraseña'), 'otra-clave-9')
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Contraseña de antigua cambiada')

    await userEvent.click(within(lista).getByRole('button', { name: 'Borrar citadel' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar usuario' }))
    expect(await screen.findByText(/Borrado/)).toHaveTextContent('Borrado citadel')
  })

  it('un juez se desactiva sin preguntar a quién lo reemplaza', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const lista = await screen.findByRole('region', { name: 'Equipos por tienda' })
    await userEvent.click(await within(lista).findByRole('button', { name: 'Desactivar a martin' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Desactivado Martín López: ya no puede entrar')
  })

  it('el admin edita los premios de cualquier tienda y puede copiar los del evento anterior', async () => {
    comoAdmin()
    renderizarEn('/admin/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    const proxima = EVENTOS.find((x) => x.estado === 'PROXIMA')! // Card Citadel, ya con sus premios
    await userEvent.click(await within(lista).findByRole('button', { name: `Premios de ${proxima.tienda} semana ${proxima.semana}` }))
    const editor = screen.getByRole('dialog', { name: 'Premios del evento' })
    expect(await within(editor).findByLabelText('Premio del puesto 1')).toHaveValue('6 sobres')

    await userEvent.clear(within(editor).getByLabelText('Premio del puesto 1'))
    await userEvent.click(within(editor).getByRole('button', { name: /Copiar del evento anterior/ }))
    await waitFor(() => expect(within(editor).getByLabelText('Premio del puesto 1')).toHaveValue('6 sobres'))
    await userEvent.click(within(editor).getByRole('button', { name: 'Quitar el premio del puesto 4' }))
    await userEvent.click(within(editor).getByRole('button', { name: 'Guardar premios' }))
    expect(await screen.findByRole('status')).toHaveTextContent('(3 premios)')
  })

  it('un admin que abre el panel de tienda vuelve al suyo', async () => {
    comoAdmin()
    const { router } = renderizarEn('/admin/tienda/estadisticas')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/eventos'))
  })
})

describe('El juez en el panel de tienda', () => {
  const comoJuez = () => entrarComo('JUEZ', { token: 'token-de-juez', expiraEn: expira() })

  it('entra al panel de su tienda', async () => {
    comoJuez()
    const { router } = renderizarEn('/admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos'))
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).getByRole('link', { name: /Eventos/ })).toBeInTheDocument()
    expect(screen.getAllByText('Panel de juez').length).toBeGreaterThan(0)
  })
})
