import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import type { DatosEvento } from '../../api/tipos'
import { EVENTOS } from '../../mocks/datos'
import { TIENDA_DEL_MOCK } from '../../mocks/handlers'
import { EVENTO_PROXIMA } from '../../mocks/inscripcion'
import { renderizarEn } from '../../test/renderizar'
import { EVENTO_EN_CURSO, servidor, url } from '../../test/servidor'
import { entrarComo } from '../../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoTienda = () => entrarComo('TIENDA', { token: 'token-de-tienda', expiraEn: expira() })
const BASE = '/admin/tienda/eventos'
const boton = (name: string) => screen.findByRole('button', { name })
const tocar = async (name: string) => userEvent.click(await boton(name))

describe('Eventos de la tienda', () => {
  it('separa los próximos de los anteriores', async () => {
    comoTienda()
    renderizarEn(BASE)
    const suyos = EVENTOS.filter((f) => f.tiendaId === TIENDA_DEL_MOCK.id)
    const jugados = suyos.filter((f) => f.estado === 'TERMINADA').length
    expect(within(await screen.findByRole('list', { name: 'Próximos' })).getAllByRole('listitem')).toHaveLength(suyos.length - jugados)
    expect(screen.getByText(/^En juego, ronda 1 de/)).toBeInTheDocument()
    await tocar('Anteriores')
    expect(within(await screen.findByRole('list', { name: 'Anteriores' })).getAllByRole('listitem')).toHaveLength(jugados)
  })
})

describe('Crear un evento', () => {
  it('avisa lo que falta, y publica con sus premios', async () => {
    comoTienda()
    let mandado: DatosEvento | undefined
    let premios: unknown
    servidor.use(
      http.post(url('/api/tienda/torneos'), async ({ request }) => {
        mandado = (await request.json()) as DatosEvento
        return HttpResponse.json({ id: 95 }, { status: 201 })
      }),
      http.post(url('/api/tienda/eventos/95/premios'), async ({ request }) => {
        premios = await request.json()
        return HttpResponse.json([])
      }),
    )
    const { router } = renderizarEn(`${BASE}/nuevo`)
    await tocar('Publicar')
    expect(screen.getByText('Falta la fecha.')).toBeInTheDocument()

    const anio = new Date().getFullYear() + 1
    await userEvent.type(screen.getByRole('textbox', { name: 'Fecha' }), `10/3/${anio}`)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Corte final' }), 'Personalizar')
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Cuántos pasan al corte' }), '6')
    await userEvent.type(screen.getByRole('textbox', { name: 'Lista hasta (opcional)' }), 'mañana')
    await tocar('Publicar')
    expect(screen.getByText('Escribila así: 19/12/2026.')).toBeInTheDocument()
    await userEvent.clear(screen.getByRole('textbox', { name: 'Lista hasta (opcional)' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Lista hasta (opcional)' }), `9/3/${anio}`)
    await tocar('Agregar premios')
    await userEvent.type(screen.getByRole('textbox', { name: 'Premio 1' }), 'Una caja')
    await tocar('Publicar')

    await waitFor(() => expect(router.state.location.pathname).toBe(BASE))
    expect(await screen.findByText('Publicado. Ya se pueden anotar.')).toBeInTheDocument()
    expect(mandado).toMatchObject({ inicio: `${anio}-03-10T19:00`, cupo: 16, topCut: 6, formato: 'Construido', mejorDeSuizo: 1, publicado: true, pideLista: true, listaHasta: `${anio}-03-09T19:00` })
    expect(premios).toEqual({ premios: [{ desde: 1, hasta: 1, descripcion: 'Una caja' }] })
  })
})

describe('Antes de empezar', () => {
  it('suma gente por mail, marca presentes y arma las mesas', async () => {
    comoTienda()
    renderizarEn(`${BASE}/${EVENTO_PROXIMA.id}`)
    await userEvent.click(await screen.findByRole('link', { name: 'Editar' }).then(() => boton('Empezar el evento')))
    expect(screen.getByRole('alert')).toHaveTextContent('Hacen falta 4 jugadores presentes')
    await userEvent.click(screen.getByRole('link', { name: 'Sumar a alguien' }))
    await userEvent.type(await screen.findByRole('textbox', { name: 'Email' }), 'nuevo@mail.com')
    await tocar('Sumar al evento')
    expect(screen.getByText('Escribí el nombre de usuario.')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre de usuario' }), 'nuevo')
    await tocar('Sumar al evento')
    expect(await screen.findByText('Sumaste a nuevo. Le mandamos un mail para terminar su cuenta.')).toBeInTheDocument()
    expect(screen.getByText('No quedan lugares.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'nuevo presente' }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'nuevo presente' })).toBeChecked())
  })

  it('cancela el evento desde Editar, avisando a cuántos les llega', async () => {
    comoTienda()
    let cancelado = ''
    servidor.use(http.delete(url('/api/tienda/eventos/:id'), ({ params }) => {
      cancelado = String(params.id)
      servidor.use( // ya no existe, y otra consulta tarda más en volver
        http.get(url('/api/tienda/eventos/:id/inscripciones'), () => HttpResponse.json({ detail: 'No existe el evento' }, { status: 404 })),
        http.get(url('/api/tienda/ligas'), async () => { await delay(100); return HttpResponse.json([]) }),
      )
      return new HttpResponse(null, { status: 204 })
    }))
    renderizarEn(`${BASE}/${EVENTO_PROXIMA.id}/editar`)
    await tocar('Cancelar evento')
    expect(screen.getByRole('alertdialog')).toHaveTextContent(/anotados?\. Les? avisamos por mail\./)
    await tocar('Sí, cancelarlo')
    expect(await screen.findByText(`${EVENTO_PROXIMA.nombre} quedó cancelado.`)).toBeInTheDocument()
    expect(cancelado).toBe(String(EVENTO_PROXIMA.id))
  })

  it('con un mail que ya tiene cuenta completa el usuario', async () => {
    comoTienda()
    renderizarEn(`${BASE}/${EVENTO_PROXIMA.id}/sumar`)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Email' }), 'juan@mail.com')
    expect(await screen.findByText('Ya tiene cuenta.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Nombre de usuario' })).toHaveValue('juanp')
  })
})

describe('Las rondas', () => {
  const RUTA = `${BASE}/${EVENTO_EN_CURSO.id}`
  const mesas = () => screen.findByRole('list', { name: /^Mesas de la ronda/ })
  async function gana(quien: string) {
    await userEvent.click(within(await mesas()).getByRole('button', { name: new RegExp(quien) }))
    await tocar(`Ganó ${quien}`)
    await waitFor(() => expect(screen.queryByRole('group', { name: 'Resultado' })).not.toBeInTheDocument())
  }

  it('ve las sanciones y los premios que sumó el juez, y puede sacar un premio', async () => {
    comoTienda()
    const { api } = await import('../../api/endpoints')
    await api.generarRonda(EVENTO_EN_CURSO.id)
    await api.publicarRonda(EVENTO_EN_CURSO.id)
    await api.sancionar(EVENTO_EN_CURSO.id, { inscripcionId: 1, tipo: 'ADVERTENCIA', motivo: 'Juego lento' })
    let quitado = ''
    const detalle = await api.evento(EVENTO_EN_CURSO.id)
    servidor.use(
      http.get(url('/api/eventos/:id'), () => HttpResponse.json({ ...detalle, premios: [{ id: 99, desde: null, hasta: null, delJuez: true, jugador: 'Caro', descripcion: 'Playmat' }] })),
      http.delete(url('/api/tienda/eventos/:id/premios/juez/:premio'), ({ params }) => { quitado = String(params.premio); return HttpResponse.json([]) }),
    )
    renderizarEn(RUTA)
    expect(await screen.findByRole('region', { name: 'Sanciones' })).toHaveTextContent('Juego lentoAdvertenciaRonda 1')
    expect(await screen.findByRole('region', { name: 'Premios que sumó el juez' })).toHaveTextContent('Aparte Playmat, Caro')
    await tocar('Quitar Playmat')
    await waitFor(() => expect(quitado).toBe('99'))
  })

  it('arma, cambia dos de lugar, publica, larga el tiempo, carga y termina', async () => {
    comoTienda()
    renderizarEn(RUTA)
    await tocar('Armar la ronda 1')
    const borrador = await screen.findByRole('list', { name: 'Mesas del borrador' })
    await userEvent.click(within(borrador).getByRole('button', { name: 'Beto' }))
    await userEvent.click(within(borrador).getByRole('button', { name: 'Eze' }))
    await waitFor(() => expect(within(borrador).getAllByRole('listitem')[0]).toHaveTextContent('1AnaEze'))
    await tocar('Publicar las mesas')
    expect(await screen.findByText('0 de 2')).toBeInTheDocument()
    await tocar('Largar el tiempo')
    await tocar('Pausar')
    await tocar('Seguir')
    await gana('Ana')
    await gana('Caro')
    expect(await boton('Armar la ronda 2')).toBeInTheDocument()
  })
})
