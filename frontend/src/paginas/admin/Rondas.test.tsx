import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderizarEn } from '../../test/renderizar'
import { EVENTO_EN_CURSO } from '../../test/servidor'
import { entrarComo } from '../../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoJuez = () => entrarComo('JUEZ', { token: 't', expiraEn: expira() })
const RUTA = `/admin/tienda/eventos/${EVENTO_EN_CURSO.id}/rondas`

/** El juez carga "gana el de la izquierda 2-0" en cada mesa en juego. */
async function cargarTodo() {
  const publicadas = await screen.findByRole('region', { name: 'Rondas publicadas' })
  for (;;) {
    const cargar = within(publicadas).queryAllByRole('button', { name: /^Cargar el resultado/ })
    if (!cargar.length) return
    await userEvent.click(cargar[0])
    await userEvent.click(within(publicadas).getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(within(publicadas).queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument())
  }
}

describe('Rondas de un evento en curso', () => {
  it('arma la ronda en borrador, intercambia dos jugadores, la publica y termina el evento', async () => {
    comoJuez()
    renderizarEn(RUTA)
    await userEvent.click(await screen.findByRole('button', { name: 'Armar ronda 1' }))

    const mesas = await screen.findByRole('list', { name: 'Mesas del borrador' })
    expect(within(mesas).getAllByRole('listitem')).toHaveLength(3)
    expect(within(mesas).getAllByRole('listitem')[0]).toHaveTextContent('Mesa 1AnavsBeto')
    expect(within(mesas).getAllByRole('listitem')[2]).toHaveTextContent('ByeEze')

    // tocar a Beto y después a Eze los cambia de lugar
    await userEvent.click(within(mesas).getByRole('button', { name: 'Beto' }))
    expect(screen.getByText('Tocá con quién cambiar a Beto')).toBeInTheDocument()
    await userEvent.click(within(mesas).getByRole('button', { name: 'Eze' }))
    await waitFor(() => expect(within(screen.getByRole('list', { name: 'Mesas del borrador' })).getAllByRole('listitem')[0])
      .toHaveTextContent('Mesa 1AnavsEze'))

    await userEvent.click(screen.getByRole('button', { name: 'Publicar ronda' }))
    expect(await screen.findByText(/0 de 2/)).toBeInTheDocument()
    await cargarTodo()
    expect(screen.getByRole('region', { name: 'Rondas publicadas' })).toHaveTextContent('Gana Ana 2-0 · reportó el juez')

    await userEvent.click(await screen.findByRole('button', { name: 'Armar ronda 2' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Publicar ronda' }))
    await cargarTodo()
    await userEvent.click(await screen.findByRole('button', { name: 'Terminar evento' }))
    const dialogo = await screen.findByRole('alertdialog')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Terminar' }))
    expect(await screen.findByText('El evento terminó. Ya cuenta en las tablas.')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'El evento terminó' })).toBeInTheDocument()
  })

  it('volver a armar descarta el borrador y arma otro', async () => {
    comoJuez()
    renderizarEn(RUTA)
    await userEvent.click(await screen.findByRole('button', { name: 'Armar ronda 1' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Volver a armar' }))
    await waitFor(() => expect(screen.getByRole('list', { name: 'Mesas del borrador' })).toBeInTheDocument())
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('marca un drop y ajusta las rondas suizas', async () => {
    comoJuez()
    renderizarEn(RUTA)
    const standing = await screen.findByRole('table', { name: 'Standing' })
    await userEvent.click(within(standing).getByRole('button', { name: 'Drop de Dani' }))
    expect(await within(standing).findByRole('button', { name: 'Vuelve a jugar Dani' })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Armar ronda 1' }))
    const mesas = await screen.findByRole('list', { name: 'Mesas del borrador' })
    expect(mesas).not.toHaveTextContent('Dani')
    expect(within(mesas).getAllByRole('listitem')).toHaveLength(2)

    const cantidad = screen.getByRole('spinbutton', { name: 'Cantidad' })
    await userEvent.clear(cantidad)
    await userEvent.type(cantidad, '4')
    await userEvent.click(screen.getByRole('button', { name: 'Cambiar' }))
    expect(await screen.findByText('Van 0 de 4')).toBeInTheDocument()
  })

  it('larga el tiempo de la ronda y corrige un resultado', async () => {
    comoJuez()
    renderizarEn(RUTA)
    await userEvent.click(await screen.findByRole('button', { name: 'Armar ronda 1' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Publicar ronda' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Largar el tiempo' }))
    expect(await screen.findByRole('timer', { name: /Tiempo de partida: quedan 3[45]:/ })).toBeInTheDocument()

    const publicadas = screen.getByRole('region', { name: 'Rondas publicadas' })
    await userEvent.click(within(publicadas).getByRole('button', { name: 'Cargar el resultado de Ana vs Beto' }))
    await userEvent.selectOptions(within(publicadas).getByRole('combobox', { name: 'Resultado' }), 'Gana Beto 2-1')
    await userEvent.click(within(publicadas).getByRole('button', { name: 'Guardar' }))
    expect(await within(publicadas).findByText(/Gana Beto 2-1/)).toBeInTheDocument()
    expect(within(screen.getByRole('table', { name: 'Standing' })).getAllByRole('row')[1]).toHaveTextContent('Beto')

    await userEvent.click(within(publicadas).getByRole('button', { name: 'Corregir el resultado de Ana vs Beto' }))
    await userEvent.click(within(publicadas).getByRole('button', { name: 'Borrar resultado' }))
    await waitFor(() => expect(within(publicadas).getByRole('button', { name: 'Cargar el resultado de Ana vs Beto' })).toBeInTheDocument())
  })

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

  it('se llega desde la lista de eventos de la tienda', async () => {
    comoJuez()
    const { router } = renderizarEn('/admin/tienda/eventos')
    await userEvent.click(await screen.findByRole('link', { name: new RegExp(`Rondas de ${EVENTO_EN_CURSO.tienda}`) }))
    await waitFor(() => expect(router.state.location.pathname).toBe(RUTA))
  })
})
