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
  it('une dos jugadores eligiéndolos con el buscador y confirmando', async () => {
    renderizarEn('/admin/jugadores')
    const unir = await screen.findByRole('region', { name: 'Unir jugadores duplicados' })
    const boton = within(unir).getByRole('button', { name: /Unir jugadores/ })
    expect(boton).toBeDisabled()

    await userEvent.type(within(unir).getByRole('searchbox', { name: /Buscar cuenta duplicada/ }), 'sofia')
    await userEvent.click(await within(unir).findByRole('button', { name: /Sofía Bravo/ }))
    await userEvent.type(within(unir).getByRole('searchbox', { name: /Buscar cuenta principal/ }), 'rodrigo')
    await userEvent.click(await within(unir).findByRole('button', { name: /Rodrigo Alarcón/ }))
    expect(boton).toBeEnabled()

    await userEvent.click(boton)
    const dialogo = screen.getByRole('alertdialog', { name: '¿Unir estos jugadores?' })
    expect(dialogo).toHaveTextContent('Sofía Bravo pasa a contarse como Rodrigo Alarcón')
    // antes de confirmar ve lo que jugó cada uno, y los eventos que jugaron los dos quedan marcados
    expect(await within(dialogo).findByRole('region', { name: 'Lo que jugó Sofía Bravo' })).toHaveTextContent(/semana \d+ · /)
    expect(within(dialogo).getByRole('region', { name: 'Lo que jugó Rodrigo Alarcón' })).toHaveTextContent(/semana \d+ · /)
    expect(within(dialogo).getByRole('alert')).toHaveTextContent('Jugaron los dos el mismo evento')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Unir' }))
    expect(await screen.findByText(/ahora se cuenta como/)).toHaveTextContent('Sofía Bravo ahora se cuenta como Rodrigo Alarcón')
  })

  it('lista las cuentas unidas y las separa', async () => {
    renderizarEn('/admin/jugadores')
    const unidos = await screen.findByRole('region', { name: 'Cuentas unidas' })
    const item = await within(unidos).findByRole('listitem')
    expect(item).toHaveTextContent(NOMBRES[15])
    expect(within(item).getByRole('link', { name: NOMBRES[0] })).toHaveAttribute('href', '/jugadores/1')

    await userEvent.click(within(item).getByRole('button', { name: /Separar/ }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Separar' }))
    expect(await screen.findByText(/vuelve a contarse por separado/)).toHaveTextContent(`${NOMBRES[15]} vuelve a contarse por separado`)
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
