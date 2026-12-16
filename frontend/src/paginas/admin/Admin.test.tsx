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
    await waitFor(() => expect(within(lista).getAllByRole('listitem')).toHaveLength(EVENTOS.length))
    expect(screen.queryByRole('region', { name: 'Cargar evento' })).not.toBeInTheDocument()
    expect(within(lista).queryByRole('button', { name: /Sincronizar/ })).not.toBeInTheDocument()
  })

  it('arma un especial en una tienda y va a su lista (B6)', async () => {
    const { router } = renderizarEn('/admin/eventos')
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

  it('borrar pide confirmación y se puede cancelar', async () => {
    renderizarEn('/admin/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    const f = EVENTOS.find((x) => x.estado === 'TERMINADA')!
    await userEvent.click(await within(lista).findByRole('button', { name: `Borrar ${f.tienda} semana ${f.semana}` }))
    const dialogo = screen.getByRole('alertdialog', { name: '¿Borrar este evento?' })
    expect(dialogo).toHaveTextContent(`${f.tienda}, semana ${f.semana}`)
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Cancelar' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()

    await userEvent.click(within(lista).getByRole('button', { name: `Borrar ${f.tienda} semana ${f.semana}` }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar evento' }))
    expect(await screen.findByText(/Borrado el evento de/)).toHaveTextContent(`${f.tienda}, semana ${f.semana}`)
  })

  it('filtra la lista por tienda', async () => {
    renderizarEn('/admin/eventos')
    const lista = await screen.findByRole('region', { name: 'Eventos cargados' })
    await userEvent.click(await within(within(lista).getByRole('group', { name: 'Filtrar por tienda' })).findByRole('button', { name: 'Antigua' }))
    await waitFor(() => {
      const items = within(lista).getAllByRole('listitem')
      expect(items).toHaveLength(EVENTOS.filter((f) => f.tiendaId === 2).length)
      expect(items.every((li) => li.textContent?.includes('Antigua'))).toBe(true)
    })
  })
})

describe('Admin · Semanas', () => {
  it('muestra cada semana con el estado de las tres tiendas y marca una no jugada', async () => {
    renderizarEn('/admin/semanas')
    const estado = await screen.findByRole('region', { name: 'Estado de las semanas' })
    const filas = within(await within(estado).findByRole('table')).getAllByRole('row').slice(1)
    expect(filas.map((f) => within(f).getByRole('rowheader').textContent)).toEqual(['Semana 4', 'Semana 3', 'Semana 2', 'Semana 1'])

    // En la semana 1 Antigua no tiene evento
    await userEvent.click(within(filas[3]).getByRole('button', { name: 'No se jugó' }))
    const dialogo = screen.getByRole('alertdialog', { name: '¿Marcar como no jugada?' })
    expect(dialogo).toHaveTextContent('Antigua no hizo su evento en la semana 1')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Marcar no jugada' }))
    expect(await screen.findByText(/quedó como no jugada/)).toHaveTextContent('Antigua quedó como no jugada en la semana 1')
  })

  it('crear una semana que ya existe muestra el error; una nueva sale bien', async () => {
    renderizarEn('/admin/semanas')
    const crear = await screen.findByRole('region', { name: 'Nueva semana' })
    await userEvent.type(within(crear).getByRole('spinbutton'), '2')
    await userEvent.click(within(crear).getByRole('button', { name: /Crear semana/ }))
    expect(await screen.findByRole('alert')).toHaveTextContent('La semana 2 ya existe')

    await userEvent.clear(within(crear).getByRole('spinbutton'))
    await userEvent.type(within(crear).getByRole('spinbutton'), '7')
    await userEvent.click(within(crear).getByRole('button', { name: /Crear semana/ }))
    expect(await screen.findByText(/creada/)).toHaveTextContent('Semana 7 creada')
  })

  it('no deja borrar una semana con eventos', async () => {
    renderizarEn('/admin/semanas')
    const borrar = await screen.findByRole('region', { name: 'Borrar semana vacía' })
    await userEvent.type(within(borrar).getByRole('spinbutton'), '3')
    await userEvent.click(within(borrar).getByRole('button', { name: /Borrar semana/ }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Borrar semana' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('tiene eventos')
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
    expect(await within(dialogo).findByRole('region', { name: 'Lo que jugó Sofía Bravo' })).toHaveTextContent(/Sem \d+ · /)
    expect(within(dialogo).getByRole('region', { name: 'Lo que jugó Rodrigo Alarcón' })).toHaveTextContent(/Sem \d+ · /)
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
