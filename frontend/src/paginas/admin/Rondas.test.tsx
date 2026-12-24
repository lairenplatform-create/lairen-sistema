import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../../test/renderizar'
import { EVENTO_EN_CURSO } from '../../test/servidor'
import { url } from '../../mocks/handlers'
import { entrarComo } from '../../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoJuez = () => entrarComo('JUEZ', { token: 't', expiraEn: expira() })
const RUTA = `/admin/tienda/eventos/${EVENTO_EN_CURSO.id}`

/** La tienda arma y publica la ronda 1; el juez no puede. */
async function conRonda() {
  for (const paso of ['generar', 'publicar']) await fetch(url(`/api/tienda/eventos/${EVENTO_EN_CURSO.id}/rondas/${paso}`), { method: 'POST' })
}

describe('El juez en un evento en juego', () => {
  it('sin mesas publicadas ve a los anotados', async () => {
    comoJuez()
    renderizarEn(RUTA)
    expect(await screen.findByText(/Cuando la tienda publique las mesas, aparecen acá/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Ana/ })).toHaveAttribute('href', `${RUTA}/jugadores/1`)
    expect(screen.queryByRole('button', { name: /Armar/ })).not.toBeInTheDocument()
  })

  it('busca una mesa y corrige el resultado; las rondas las arma la tienda', async () => {
    await conRonda()
    comoJuez()
    renderizarEn(RUTA)
    const mesas = await screen.findByRole('region', { name: 'Mesas' })
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar mesa o jugador' }), 'caro')
    expect(within(mesas).getAllByRole('listitem')).toHaveLength(1)
    await userEvent.click(within(mesas).getByRole('button', { name: /Caro/ }))
    expect(within(mesas).getByRole('link', { name: 'Mazo y sanciones de Dani' })).toHaveAttribute('href', `${RUTA}/jugadores/4`)
    await userEvent.click(within(mesas).getByRole('button', { name: 'Ganó Caro' }))
    await waitFor(() => expect(within(mesas).queryByRole('group', { name: 'Resultado' })).not.toBeInTheDocument())
    await userEvent.clear(screen.getByRole('searchbox', { name: 'Buscar mesa o jugador' }))
    expect(within(mesas).getAllByRole('listitem')[0]).toHaveTextContent('Falta el resultado') // la pendiente primero
    await userEvent.click(within(mesas).getByRole('button', { name: /Ana/ }))
    await userEvent.click(within(mesas).getByRole('button', { name: 'Empate' }))
    expect(await screen.findByText(/La tienda arma la ronda que sigue/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Armar/ })).not.toBeInTheDocument()
  })

  it('cambia cuántas rondas suizas se juegan, nunca menos que las publicadas', async () => {
    await conRonda()
    comoJuez()
    renderizarEn(RUTA)
    const rondas = await screen.findByRole('group', { name: 'Rondas suizas' })
    await userEvent.click(within(rondas).getByRole('button', { name: 'Una ronda más' }))
    expect(await screen.findByText('Ronda 1 de 3')).toBeInTheDocument()
    for (const quedan of [2, 1]) {
      await userEvent.click(within(rondas).getByRole('button', { name: 'Una ronda menos' }))
      expect(await screen.findByText(`Ronda 1 de ${quedan}`)).toBeInTheDocument()
    }
    expect(within(rondas).getByRole('button', { name: 'Una ronda menos' })).toBeDisabled()
  })

  it('B12: suma un premio aparte (sorteo)', async () => {
    await conRonda()
    comoJuez()
    renderizarEn(RUTA)
    const form = await screen.findByRole('form', { name: 'Sumar un premio' })
    await userEvent.click(within(form).getByRole('button', { name: 'Sumar premio' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('Escribí el premio.')
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Para quién' }), 'Aparte, no va por puesto')
    expect(within(form).getByRole('combobox', { name: 'Quién lo ganó (opcional)' })).toHaveValue('')
    await userEvent.type(within(form).getByRole('textbox', { name: 'Premio' }), 'Playmat')
    await userEvent.click(within(form).getByRole('button', { name: 'Sumar premio' }))
    expect(await screen.findByText('Listo. Sumaste Playmat.')).toBeInTheDocument()
  })

  it('B13: sanciona con motivo desde el jugador, ve su mazo y saca la sanción', async () => {
    await conRonda()
    comoJuez()
    renderizarEn(`${RUTA}/jugadores/1`)
    expect(await screen.findByText('Ronda 1, mesa 1, contra Beto')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Mazo' })).toHaveTextContent('4 cartas4 Dragón')
    const form = screen.getByRole('form', { name: 'Sancionar' })
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar advertencia' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('Escribí el motivo.')
    await userEvent.type(within(form).getByRole('textbox', { name: 'Motivo' }), 'Lenguaje')
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar advertencia' }))
    const sanciones = await screen.findByRole('region', { name: 'Sanciones' })
    expect(sanciones).toHaveTextContent('AdvertenciaLenguajeRonda 1')

    // descalificar se confirma y ya no se lo puede sancionar más
    await userEvent.selectOptions(within(form).getByRole('combobox', { name: 'Sanción' }), 'Descalificación')
    expect(form).toHaveTextContent('Ana queda afuera del evento y Beto gana la mesa 1.')
    await userEvent.type(within(form).getByRole('textbox', { name: 'Motivo' }), 'Hizo trampa')
    await userEvent.click(within(form).getByRole('button', { name: 'Descalificar' }))
    expect(within(form).getByText(/¿Seguro\?/)).toBeInTheDocument()
    await userEvent.click(within(form).getByRole('button', { name: 'Descalificar' }))
    expect(await screen.findByText('No juega más este evento')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: 'Sancionar' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Quitar la sanción: Descalificación' }))
    expect(await screen.findByRole('form', { name: 'Sancionar' })).toBeInTheDocument()
  })

  it('Mis eventos: lo que se juega, y contesta la invitación del admin', async () => {
    comoJuez()
    renderizarEn('/admin/tienda/eventos')
    const vivo = await screen.findByRole('region', { name: EVENTO_EN_CURSO.nombre })
    expect(within(vivo).getByRole('link', { name: 'Ir al evento' })).toHaveAttribute('href', RUTA)
    expect(screen.getAllByRole('link', { name: 'En curso' })[0]).toHaveAttribute('href', RUTA)
    await userEvent.click(await screen.findByRole('button', { name: 'Aceptar arbitrar el evento de Antigua' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Listo. Arbitrás el evento de Antigua.')
    expect(screen.queryByRole('region', { name: 'Te invitaron a arbitrar' })).not.toBeInTheDocument()
  })
})
