import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { guardarSesion } from '../../api/sesion'
import { FECHAS } from '../../mocks/datos'
import { ESTADISTICAS_DE_EJEMPLO, TIENDA_DEL_MOCK } from '../../mocks/handlers'
import { renderizarEn } from '../../test/renderizar'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoTienda = () => guardarSesion({ token: 'token-de-tienda', tipo: 'Bearer', expiraEn: expira(), rol: 'TIENDA', tienda: TIENDA_DEL_MOCK })
const comoAdmin = () => guardarSesion({ token: 'token-de-ejemplo', tipo: 'Bearer', expiraEn: expira(), rol: 'ADMIN', tienda: null })

describe('Panel de una tienda', () => {
  it('entra a su propio panel, con sus secciones y sin las del admin', async () => {
    comoTienda()
    const { router } = renderizarEn('/admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/fechas'))
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(
      expect.arrayContaining([expect.stringContaining('Fechas'), expect.stringContaining('Semanas'), expect.stringContaining('Estadísticas')]))
    expect(within(nav).queryByRole('link', { name: /Usuarios|Jugadores/ })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(`Fechas de ${TIENDA_DEL_MOCK.nombre}`)
  })

  it('si intenta abrir una sección del admin, vuelve a su panel', async () => {
    comoTienda()
    const { router } = renderizarEn('/admin/usuarios')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/fechas'))
  })

  it('lista solo sus fechas, sin filtro por tienda', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/fechas')
    const lista = await screen.findByRole('region', { name: 'Fechas cargadas' })
    await waitFor(() => expect(within(lista).getAllByRole('listitem'))
      .toHaveLength(FECHAS.filter((f) => f.tiendaId === TIENDA_DEL_MOCK.id).length))
    expect(within(lista).queryByRole('group', { name: 'Filtrar por tienda' })).not.toBeInTheDocument()
  })

  it('con la semana cerrada no puede borrar: lo dice el back', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/fechas')
    const lista = await screen.findByRole('region', { name: 'Fechas cargadas' })
    const vieja = FECHAS.find((f) => f.tiendaId === TIENDA_DEL_MOCK.id && f.semana < 3)!
    await userEvent.click(await within(lista).findByRole('button', { name: `Borrar ${vieja.tienda} semana ${vieja.semana}` }))
    const dialogo = screen.getByRole('alertdialog')
    expect(dialogo).toHaveTextContent('solo la puede borrar el admin')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Borrar fecha' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('ya cerró')
  })

  it('carga los premios de una fecha suya', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/fechas')
    const lista = await screen.findByRole('region', { name: 'Fechas cargadas' })
    // la de la semana 4 (en curso), que tiene una fecha jugada anterior (la de la semana 3)
    const f = FECHAS.find((x) => x.tiendaId === TIENDA_DEL_MOCK.id && x.estado === 'EN_CURSO')!
    await userEvent.click(await within(lista).findByRole('button', { name: `Premios de ${f.tienda} semana ${f.semana}` }))

    const editor = screen.getByRole('dialog', { name: 'Premios de la fecha' })
    // Antigua todavía no cargó premios: arranca con los puestos 1 a 4 vacíos
    const puestos = await within(editor).findAllByRole('textbox')
    expect(puestos).toHaveLength(4)
    await userEvent.type(within(editor).getByLabelText('Premio del puesto 1'), '$15.000 en crédito')
    await userEvent.type(within(editor).getByLabelText('Premio del puesto 2'), '3 sobres')
    await userEvent.click(within(editor).getByRole('button', { name: 'Agregar puesto' }))
    expect(within(editor).getByLabelText('Premio del puesto 5')).toBeInTheDocument()

    // la fecha anterior de Antigua tampoco tiene premios
    await userEvent.click(within(editor).getByRole('button', { name: /Copiar de la fecha anterior/ }))
    expect(await within(editor).findByText(/no tenía premios/)).toBeInTheDocument()

    await userEvent.click(within(editor).getByRole('button', { name: 'Guardar premios' }))
    expect(await screen.findByText(/Premios guardados/)).toHaveTextContent(`Premios guardados: ${f.tienda}, semana ${f.semana} (2 puestos)`)
  })

  it('en Semanas marca como no jugada una semana pendiente', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/semanas')
    const semanas = await screen.findByRole('list', { name: 'Semanas' })
    // en los datos de ejemplo Antigua no tiene fecha en la semana 1
    const pendiente = within(semanas).getAllByRole('listitem').find((li) => li.textContent?.startsWith('Semana 1'))!
    expect(pendiente).toHaveTextContent('Pendiente')
    await userEvent.click(within(pendiente).getByRole('button', { name: 'No se jugó' }))
    const dialogo = screen.getByRole('alertdialog', { name: '¿Marcar como no jugada?' })
    expect(dialogo).toHaveTextContent('Antigua no hizo su fecha en la semana 1')
    expect(dialogo).toHaveTextContent('Si la vas a recuperar otra semana, no la marques')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Marcar no jugada' }))
    expect(await screen.findByText(/quedó como no jugada/)).toHaveTextContent('La semana 1 quedó como no jugada')
  })

  it('muestra las estadísticas de la tienda', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/estadisticas')
    const resumen = await screen.findByRole('region', { name: 'Resumen' })
    // el texto incluye el nombre del ícono (en jsdom no hay fuente de íconos)
    expect(resumen).toHaveTextContent(new RegExp(`Fechas jugadas \\w+${ESTADISTICAS_DE_EJEMPLO.fechasJugadas}1 no jugada`))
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

describe('Admin · Usuarios', () => {
  it('lista tiendas y jueces agrupados por tienda, con el juez activo marcado', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const antigua = await screen.findByRole('region', { name: 'Antigua' })
    const items = await within(antigua).findAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Usuario de tienda · antigua'),
      expect.stringMatching(/Martín López.*Juez activo/),
      expect.stringContaining('Sofía Pérez'),
    ])
    expect(within(antigua).getByRole('combobox', { name: 'Juez activo de Antigua' })).toHaveDisplayValue('Martín López')
    const citadel = screen.getByRole('region', { name: 'Card Citadel' })
    expect(within(citadel).getByRole('combobox', { name: 'Juez activo de Card Citadel' })).toHaveDisplayValue('La tienda (juez de tienda)')
  })

  it('crea un juez con su nombre completo', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const form = await screen.findByRole('region', { name: 'Nuevo usuario' })
    await within(form).findByRole('option', { name: 'Magic Dealers' })
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Tienda/ }), 'Magic Dealers')
    const crear = within(form).getByRole('button', { name: 'Crear juez' })
    await userEvent.type(within(form).getByRole('textbox', { name: /^Usuario/ }), 'juez-dealers')
    await userEvent.type(within(form).getByLabelText(/^Contraseña/), 'clave-segura-1')
    expect(crear).toBeDisabled() // falta el nombre completo
    await userEvent.type(within(form).getByRole('textbox', { name: /^Nombre completo/ }), 'Lucía Díaz')
    await userEvent.click(crear)
    expect(await screen.findByRole('status')).toHaveTextContent('Juez juez-dealers creado para Magic Dealers y quedó como juez activo')
  })

  it('crea el usuario de una tienda y no deja repetirlo', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const form = await screen.findByRole('region', { name: 'Nuevo usuario' })
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Tipo/ }), 'Usuario de tienda')
    expect(within(form).queryByRole('textbox', { name: /^Nombre completo/ })).not.toBeInTheDocument()
    await within(form).findByRole('option', { name: 'Antigua' })
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: /^Tienda/ }), 'Antigua')
    await userEvent.type(within(form).getByRole('textbox', { name: /^Usuario/ }), 'antigua-2')
    await userEvent.type(within(form).getByLabelText(/^Contraseña/), 'clave-segura-1')
    await userEvent.click(within(form).getByRole('button', { name: 'Crear usuario de tienda' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Antigua ya tiene su usuario de tienda')
  })

  it('cambia la contraseña y borra un usuario', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const lista = await screen.findByRole('region', { name: 'Usuarios por tienda' })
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

  it('para desactivar al juez activo pide elegir quién lo reemplaza', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const lista = await screen.findByRole('region', { name: 'Usuarios por tienda' })
    await userEvent.click(await within(lista).findByRole('button', { name: 'Desactivar a martin' }))
    const dialogo = screen.getByRole('alertdialog', { name: '¿Quién queda como juez?' })
    const confirmar = within(dialogo).getByRole('button', { name: 'Un momento…' })
    expect(confirmar).toBeDisabled() // hasta elegir el reemplazo
    const opciones = within(dialogo).getAllByRole('option').map((o) => o.textContent)
    expect(opciones).toEqual(['Elegí el reemplazo…', 'Sofía Pérez', 'La tienda (juez de tienda)'])
    await userEvent.selectOptions(within(dialogo).getByRole('combobox', { name: 'Nuevo juez activo' }), 'Sofía Pérez')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Desactivar y cambiar juez' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Desactivado Martín López y cambiado el juez activo de Antigua')
  })

  it('un juez que no es el activo se desactiva sin preguntar', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const lista = await screen.findByRole('region', { name: 'Usuarios por tienda' })
    await userEvent.click(await within(lista).findByRole('button', { name: 'Desactivar a sofia' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Desactivado Sofía Pérez: ya no puede entrar')
  })

  it('el admin elige el juez activo de una tienda', async () => {
    comoAdmin()
    renderizarEn('/admin/usuarios')
    const antigua = await screen.findByRole('region', { name: 'Antigua' })
    await userEvent.selectOptions(await within(antigua).findByRole('combobox', { name: 'Juez activo de Antigua' }), 'La tienda (juez de tienda)')
    expect(await screen.findByRole('status')).toHaveTextContent('En Antigua ahora arbitra Antigua (juez de tienda)')
  })

  it('el admin edita los premios de cualquier tienda y puede copiar los de la fecha anterior', async () => {
    comoAdmin()
    renderizarEn('/admin/fechas')
    const lista = await screen.findByRole('region', { name: 'Fechas cargadas' })
    const proxima = FECHAS.find((x) => x.estado === 'PROXIMA')! // Card Citadel, ya con sus premios
    await userEvent.click(await within(lista).findByRole('button', { name: `Premios de ${proxima.tienda} semana ${proxima.semana}` }))
    const editor = screen.getByRole('dialog', { name: 'Premios de la fecha' })
    expect(await within(editor).findByLabelText('Premio del puesto 1')).toHaveValue('6 sobres')

    await userEvent.clear(within(editor).getByLabelText('Premio del puesto 1'))
    await userEvent.click(within(editor).getByRole('button', { name: /Copiar de la fecha anterior/ }))
    await waitFor(() => expect(within(editor).getByLabelText('Premio del puesto 1')).toHaveValue('6 sobres'))
    await userEvent.click(within(editor).getByRole('button', { name: 'Quitar el puesto 4' }))
    await userEvent.click(within(editor).getByRole('button', { name: 'Guardar premios' }))
    expect(await screen.findByRole('status')).toHaveTextContent('(3 puestos)')
  })

  it('un admin que abre el panel de tienda vuelve al suyo', async () => {
    comoAdmin()
    const { router } = renderizarEn('/admin/tienda/estadisticas')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/fechas'))
  })
})

describe('Jueces en el panel de tienda', () => {
  const comoJuez = () => guardarSesion({ token: 'token-de-juez', tipo: 'Bearer', expiraEn: expira(), rol: 'JUEZ', tienda: TIENDA_DEL_MOCK })

  it('la tienda ve sus jueces y elige quién arbitra', async () => {
    comoTienda()
    renderizarEn('/admin/tienda/jueces')
    const lista = await screen.findByRole('list', { name: 'Jueces de la tienda' })
    const items = within(lista).getAllByRole('listitem')
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('Antigua (juez de tienda)'),
      expect.stringMatching(/Martín López.*Activo/),
      expect.stringContaining('Sofía Pérez'),
    ])
    await userEvent.click(within(lista).getByRole('button', { name: 'Hacer activo a Sofía Pérez' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Ahora arbitra Sofía Pérez')
    await waitFor(() => expect(within(lista).getByRole('button', { name: 'Hacer activo a Martín López' })).toBeEnabled())
  })

  it('el juez entra al panel de su tienda, sin la sección Jueces', async () => {
    comoJuez()
    const { router } = renderizarEn('/admin')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/fechas'))
    const nav = screen.getAllByRole('navigation', { name: 'Tienda' })[0]
    expect(within(nav).getByRole('link', { name: /Fechas/ })).toBeInTheDocument()
    expect(within(nav).queryByRole('link', { name: /Jueces/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Panel de juez').length).toBeGreaterThan(0)
  })

  it('si el juez abre la sección Jueces, vuelve a sus fechas', async () => {
    comoJuez()
    const { router } = renderizarEn('/admin/tienda/jueces')
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/fechas'))
  })
})
