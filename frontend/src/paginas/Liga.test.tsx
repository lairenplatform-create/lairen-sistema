import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'

describe('B16 · ligas', () => {
  it('la página pública muestra las reglas, la tabla y se llega desde la tienda', async () => {
    renderizarEn('/ligas/1')
    expect(await screen.findByRole('heading', { name: 'Liga de verano' })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Reglas' })).toHaveTextContent('Ganar 3, empatar 1 y perder 0 por partida')
    expect(screen.getByRole('list', { name: 'Reglas' })).toHaveTextContent('No cuenta la peor fecha')
    const filas = within(screen.getByRole('table', { name: 'Tabla de la liga' })).getAllByRole('row')
    expect(filas[1]).toHaveTextContent('Lucas Ferreyra')
    expect(filas[1]).toHaveTextContent('14')
  })

  it('la tienda crea una liga y carga un ajuste que se ve en la tabla', async () => {
    entrarComo('TIENDA', { token: 'token-de-tienda' })
    renderizarEn('/admin/tienda/ligas')
    const nueva = await screen.findByRole('form', { name: 'Nueva liga' })
    await userEvent.type(within(nueva).getByRole('textbox', { name: 'Nombre' }), 'Liga de invierno')
    await userEvent.click(within(nueva).getByRole('button', { name: 'Crear liga' }))
    expect(await screen.findByRole('region', { name: 'Liga de invierno' })).toBeInTheDocument()

    const verano = screen.getByRole('region', { name: 'Liga de verano' })
    expect(within(verano).queryByRole('button', { name: 'Borrar Liga de verano' })).not.toBeInTheDocument() // arrancó
    const ajuste = await within(verano).findByRole('form', { name: 'Nuevo ajuste' })
    await userEvent.selectOptions(within(ajuste).getByRole('combobox', { name: 'Jugador' }), 'Martina Ríos')
    fireEvent.change(within(ajuste).getByRole('spinbutton', { name: 'Puntos' }), { target: { value: '-2' } })
    await userEvent.type(within(ajuste).getByRole('textbox', { name: 'Motivo' }), 'Llegó tarde')
    await userEvent.click(within(ajuste).getByRole('button', { name: 'Ajustar' }))
    await waitFor(() => expect(within(verano).getByRole('list', { name: 'Ajustes' })).toHaveTextContent('-2 Martina Ríos · Llegó tarde'))
  })
})
