import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { EVENTOS, NOMBRES } from '../../mocks/datos'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

// Todas las pantallas de admin necesitan sesión
beforeEach(() => {
  entrarComo('ADMIN', { token: 'token-de-ejemplo', expiraEn: new Date(Date.now() + 3_600_000).toISOString() })
})

describe('Admin · Eventos', () => {
  it('lista los eventos cargados, sin alta por link ni sincronización', async () => {
    renderizarEn('/admin/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    await waitFor(() => expect(within(lista).getAllByRole('listitem')).toHaveLength(EVENTOS.filter((f) => f.estado !== 'TERMINADA').length))
    expect(screen.queryByRole('region', { name: 'Cargar evento' })).not.toBeInTheDocument()
    expect(within(lista).queryByRole('button', { name: /Sincronizar/ })).not.toBeInTheDocument()
  })

  it('arma un especial en una tienda y va a su lista (B6)', async () => {
    const { router } = renderizarEn('/admin/eventos/nuevo')
    const nuevo = await screen.findByRole('region', { name: 'Nuevo especial' })
    expect(within(nuevo).getByLabelText('Tipo')).toHaveValue('COPA')
    await userEvent.selectOptions(within(nuevo).getByLabelText('Tipo'), 'REGIONAL')
    await userEvent.selectOptions(within(nuevo).getByLabelText('Tienda'), await within(nuevo).findByRole('option', { name: 'Antigua' }))
    await userEvent.type(within(nuevo).getByLabelText(/Nombre/), 'Regional Buenos Aires')
    await userEvent.type(within(nuevo).getByLabelText(/Día y hora/), '2026-12-20T19:00')
    await userEvent.type(within(nuevo).getByLabelText(/Cupo/), '32')
    await userEvent.click(within(nuevo).getByRole('button', { name: 'Crear especial' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/eventos/94'))
  })

  it('arma un especial en una convención, con el nombre del lugar', async () => {
    const { router } = renderizarEn('/admin/eventos/nuevo')
    const nuevo = await screen.findByRole('region', { name: 'Nuevo especial' })
    await userEvent.selectOptions(within(nuevo).getByLabelText('Tienda'), 'En una convención…')
    await userEvent.type(within(nuevo).getByLabelText(/^Convención/), 'Comic-Con')
    await userEvent.type(within(nuevo).getByLabelText(/^Dirección/), 'Costa Salguero')
    await userEvent.type(within(nuevo).getByLabelText(/Día y hora/), '2026-12-20T19:00')
    await userEvent.type(within(nuevo).getByLabelText(/Cupo/), '32')
    await userEvent.click(within(nuevo).getByRole('button', { name: 'Crear especial' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/eventos/95'))
  })

  it('borrar pide confirmación y se puede cancelar', async () => {
    renderizarEn('/admin/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    const f = EVENTOS.find((x) => x.estado === 'TERMINADA')!
    await userEvent.click(screen.getByRole('button', { name: 'Anteriores' }))
    await userEvent.click(await within(lista).findByRole('button', { name: `Borrar ${f.nombre}` }))
    const dialogo = screen.getByRole('alertdialog', { name: '¿Borrar este evento?' })
    expect(dialogo).toHaveTextContent(`${f.nombre}`)
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    await userEvent.click(within(lista).getByRole('button', { name: `Borrar ${f.nombre}` }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar evento' }))
    expect(await screen.findByText(/Borrado el evento de/)).toHaveTextContent(`${f.nombre}`)
  })

  it('filtra la lista por tienda', async () => {
    renderizarEn('/admin/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    await userEvent.click(await within(within(lista).getByRole('group', { name: 'Filtrar por tienda' })).findByRole('button', { name: 'Antigua' }))
    await waitFor(() => {
      const items = within(lista).getAllByRole('listitem')
      expect(items).toHaveLength(EVENTOS.filter((f) => f.tiendaId === 2 && f.estado !== 'TERMINADA').length)
      expect(items.every((li) => li.textContent?.includes('Antigua'))).toBe(true)
    })
  })
})

describe('Admin · Jugadores', () => {
  it('busca una cuenta, ve lo suyo y le suma y le separa lo que jugó sin cuenta', async () => {
    renderizarEn('/admin/jugadores')
    expect(await screen.findByText('15 jugadores')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('searchbox'), 'rodrigo@')
    expect(screen.getByRole('status')).toHaveTextContent('1 de 15 jugadores')
    const fila = screen.getByRole('link', { name: /Rodrigo Alarcón/ })
    expect(fila).toHaveTextContent('1 sanción')
    await userEvent.click(fila)

    expect(await screen.findByRole('region', { name: 'Sanciones' })).toHaveTextContent('Llegó tarde a la mesa.Semana 1, ronda 1. 4 de agosto')
    expect(screen.getByRole('link', { name: 'Ver perfil' })).toHaveAttribute('href', '/jugadores/1')
    const sumar = screen.getByRole('form', { name: 'Sumar lo que jugó sin cuenta' })
    await userEvent.click(within(sumar).getByRole('button', { name: 'Sumar' }))
    expect(within(sumar).getByRole('alert')).toHaveTextContent('Elegí un nombre.')
    await userEvent.selectOptions(within(sumar).getByRole('combobox'), await within(sumar).findByRole('option', { name: 'Rodri A., Antigua' }))
    await userEvent.click(within(sumar).getByRole('button', { name: 'Sumar' }))
    expect(await screen.findByText('Listo. Los resultados de Rodri A. ahora son de Rodrigo Alarcón.')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: `Separar ${NOMBRES[15]}` }))
    expect(await screen.findByText(`Listo. ${NOMBRES[15]} quedó aparte de la cuenta de Rodrigo Alarcón.`)).toBeInTheDocument()
  })
})

describe('Admin · Pendientes', () => {
  it('suma un historial, y no deja si jugaron el mismo evento', async () => {
    renderizarEn('/admin/pendientes')
    await userEvent.click(await screen.findByRole('link', { name: /Julián/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Julián y Juli jugaron el mismo evento: Liga de los viernes, fecha 3.')
    expect(screen.queryByRole('button', { name: 'Es la misma persona' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    expect(screen.getByText('Escribí el motivo.')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Por qué lo rechazás' }), 'No sos vos')
    await userEvent.click(screen.getByRole('button', { name: 'Rechazar' }))
    expect(await screen.findByText('Pedido rechazado. Le avisamos a julian por mail.')).toBeInTheDocument()

    await userEvent.click(await screen.findByRole('link', { name: /Nicolás/ }))
    expect(await screen.findByRole('region', { name: 'Quiere sumar' })).toHaveTextContent('Liga de Antigua, fecha 424 de noviembre3.º')
    await userEvent.click(screen.getByRole('button', { name: 'Es la misma persona' }))
    expect(await screen.findByText('Listo. Los resultados de Nico P. ahora son de Nicolás.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('list', { name: 'Historiales' })).not.toBeInTheDocument())
  })
})

describe('Admin · Entretienda (B19)', () => {
  it('muestra el actual con sus ligas y arma uno nuevo con las ligas aprobadas', async () => {
    renderizarEn('/admin/entretienda')
    const actual = await screen.findByRole('region', { name: 'Temporada I' })
    expect(actual).toHaveTextContent('El que muestra el inicio')
    expect(within(actual).getByRole('list', { name: 'Ligas de Temporada I' })).toHaveTextContent('Liga de verano')

    const nuevo = screen.getByRole('form', { name: 'Nuevo Entretienda' })
    const crear = within(nuevo).getByRole('button', { name: /Crear/ })
    await userEvent.type(within(nuevo).getByLabelText('Nombre'), 'Temporada II')
    expect(crear).toBeDisabled() // sin ligas no se puede
    // solo las aprobadas: la oficial pendiente no aparece
    expect(within(nuevo).queryByRole('checkbox', { name: /Oficial 2027/ })).not.toBeInTheDocument()
    await userEvent.click(await within(nuevo).findByRole('checkbox', { name: /Liga de verano/ }))
    await userEvent.click(crear)
    await waitFor(() => expect(within(nuevo).getByLabelText('Nombre')).toHaveValue(''))
  })
})
