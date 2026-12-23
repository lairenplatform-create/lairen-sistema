import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../../test/renderizar'
import { EVENTO_EN_CURSO } from '../../test/servidor'
import { entrarComo } from '../../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoJuez = () => entrarComo('JUEZ', { token: 't', expiraEn: expira() })
const RUTA = `/admin/tienda/eventos/${EVENTO_EN_CURSO.id}`

describe('Lo del juez en un evento en curso', () => {
  it('B12: el juez suma un premio aparte (sorteo)', async () => {
    comoJuez()
    renderizarEn(RUTA)
    const premios = await screen.findByRole('region', { name: 'Premios del juez' })
    await userEvent.selectOptions(within(premios).getByRole('combobox', { name: 'Para quién' }), 'Aparte (sorteo)')
    expect(within(premios).getByRole('combobox', { name: 'Ganador' })).toHaveValue('')
    await userEvent.type(within(premios).getByRole('textbox', { name: 'Premio' }), 'Playmat')
    await userEvent.click(within(premios).getByRole('button', { name: 'Sumar' }))
    await waitFor(() => expect(within(premios).getByRole('textbox', { name: 'Premio' })).toHaveValue(''))
  })

  it('B13: el juez sanciona con motivo y saca la sanción', async () => {
    comoJuez()
    renderizarEn(RUTA)
    const sanciones = await screen.findByRole('region', { name: 'Sanciones' })
    await userEvent.selectOptions(within(sanciones).getByRole('combobox', { name: 'Jugador' }), 'Ana')
    await userEvent.selectOptions(within(sanciones).getByRole('combobox', { name: 'Sanción' }), 'Advertencia')
    await userEvent.type(within(sanciones).getByRole('textbox', { name: 'Motivo' }), 'Lenguaje')
    await userEvent.click(within(sanciones).getByRole('button', { name: 'Sancionar' }))
    const lista = await within(sanciones).findByRole('list', { name: 'Sanciones del evento' })
    expect(lista).toHaveTextContent('Ana · Advertencia · Lenguaje')
    await userEvent.click(within(lista).getByRole('button', { name: 'Sacar la sanción a Ana: Advertencia' }))
    await waitFor(() => expect(within(sanciones).queryByRole('list', { name: 'Sanciones del evento' })).not.toBeInTheDocument())
  })
})
