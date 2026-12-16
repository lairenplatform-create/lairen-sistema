import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { EVENTO_PROXIMA } from '../mocks/inscripcion'
import { renderizarEn } from '../test/renderizar'
import { entrarComo } from '../test/sesiones'

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoJugador = () => entrarComo('JUGADOR', { token: 't', expiraEn: expira(), usuario: 'juanp', nombre: 'Juan Pérez' })
const comoTienda = () => entrarComo('TIENDA', { token: 't', expiraEn: expira() })
const RUTA = `/eventos/${EVENTO_PROXIMA.id}`

describe('Anotarse a un evento (página pública)', () => {
  it('sin sesión muestra quién va y manda a entrar', async () => {
    const { router } = renderizarEn(RUTA)
    const seccion = await screen.findByRole('region', { name: 'Inscripción' })
    expect(await within(seccion).findByText('1 de 2 lugares · Quedan 1 · Top 8')).toBeInTheDocument()
    expect(within(seccion).getByRole('list', { name: 'Van' })).toHaveTextContent('Ana Gómez')
    await userEvent.click(within(seccion).getByRole('link', { name: /Entrá para anotarte/ }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    expect(router.state.location.state).toEqual({ volverA: RUTA })
  })

  it('un jugador se anota, ve que está anotado y se puede bajar', async () => {
    comoJugador()
    renderizarEn(RUTA)
    const seccion = await screen.findByRole('region', { name: 'Inscripción' })
    await userEvent.click(await within(seccion).findByRole('button', { name: 'Anotarme' }))
    expect(await within(seccion).findByRole('status')).toHaveTextContent('Estás anotado')
    expect(within(seccion).getByRole('list', { name: 'Van' })).toHaveTextContent('Juan Pérez')
    expect(within(seccion).getByText(/Cupo lleno/)).toBeInTheDocument()

    await userEvent.click(within(seccion).getByRole('button', { name: 'Bajarme' }))
    expect(await within(seccion).findByRole('button', { name: 'Anotarme' })).toBeInTheDocument()
  })

  it('con el cupo lleno queda en espera con su número', async () => {
    comoTienda()
    const panel = renderizarEn(`/admin/tienda/eventos/${EVENTO_PROXIMA.id}`)
    await userEvent.type(await screen.findByPlaceholderText('Buscar por nombre'), 'Pepe Nuevo')
    await userEvent.click(await screen.findByRole('button', { name: /como nuevo/ }))
    await screen.findByText('Anotados (2/2)')
    panel.qc.clear()
    document.body.innerHTML = ''

    comoJugador()
    renderizarEn(RUTA)
    const seccion = await screen.findByRole('region', { name: 'Inscripción' })
    await userEvent.click(await within(seccion).findByRole('button', { name: 'Anotarme en la espera' }))
    expect(await within(seccion).findByRole('status')).toHaveTextContent('Estás en la lista de espera (#1)')
    expect(within(seccion).getByRole('list', { name: 'Lista de espera' })).toHaveTextContent('Juan Pérez')
  })
})

describe('La lista del evento en el panel de la tienda', () => {
  it('crea un evento nuevo y va a su lista', async () => {
    comoTienda()
    const { router } = renderizarEn('/admin/tienda/eventos')
    const tarjeta = await screen.findByRole('region', { name: 'Nuevo evento' })
    expect(within(tarjeta).getByLabelText('Tipo')).toHaveValue('FECHA_LIGA') // una tienda del Entretienda elige
    expect(await within(tarjeta).findByLabelText('Semana')).toHaveValue('5') // la semana 4 ya tiene evento
    await userEvent.type(within(tarjeta).getByLabelText(/Día y hora/), '2026-12-20T19:00')
    await userEvent.type(within(tarjeta).getByLabelText(/Cupo/), '16')
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Crear evento' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos/97'))
  })

  it('anota a alguien, marca presentes y empieza el evento', async () => {
    comoTienda()
    renderizarEn(`/admin/tienda/eventos/${EVENTO_PROXIMA.id}`)
    expect(await screen.findByRole('textbox', { name: 'Link para anotarse' })).toHaveValue(`${window.location.origin}${RUTA}`)

    // buscar a uno que ya jugó o anotar uno nuevo
    await userEvent.type(screen.getByPlaceholderText('Buscar por nombre'), 'Lucas Nuevo')
    await userEvent.click(await screen.findByRole('button', { name: 'Anotar a «Lucas Nuevo» como nuevo' }))
    const anotados = await screen.findByRole('list', { name: 'Anotados' })
    await waitFor(() => expect(within(anotados).getAllByRole('listitem')).toHaveLength(2))
    expect(anotados).toHaveTextContent('Lo anotó la tienda')

    const empezar = screen.getByRole('button', { name: 'Empezar evento' })
    expect(empezar).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Todos presentes' }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Lucas Nuevo presente' })).toBeChecked())
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ana Gómez presente' }))
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Ana Gómez presente' })).not.toBeChecked())
    expect(screen.getByRole('button', { name: 'Empezar evento' })).toBeDisabled()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ana Gómez presente' }))

    await waitFor(() => expect(screen.getByRole('button', { name: 'Empezar evento' })).toBeEnabled())
    await userEvent.click(screen.getByRole('button', { name: 'Empezar evento' }))
    const dialogo = await screen.findByRole('alertdialog')
    expect(dialogo).toHaveTextContent('Juegan los 2 presentes')
    await userEvent.click(within(dialogo).getByRole('button', { name: 'Empezar' }))
    expect(await screen.findByText(/El evento empezó. Se cerró la inscripción./)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Link para anotarse' })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Ana Gómez presente' })).toBeDisabled()
  })

  it('no deja bajar el cupo por debajo de los anotados', async () => {
    comoTienda()
    renderizarEn(`/admin/tienda/eventos/${EVENTO_PROXIMA.id}`)
    await userEvent.type(await screen.findByPlaceholderText('Buscar por nombre'), 'Lucas Nuevo')
    await userEvent.click(await screen.findByRole('button', { name: /como nuevo/ }))
    await screen.findByText('Anotados (2/2)')
    const cupo = screen.getByRole('spinbutton')
    await userEvent.clear(cupo)
    await userEvent.type(cupo, '1')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    // el navegador no deja mandar menos de 2; con 2 sí, y con 3 sube el cupo
    await userEvent.clear(cupo)
    await userEvent.type(cupo, '3')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(await screen.findByText(/Guardado/)).toBeInTheDocument()
    expect(await screen.findByText('Anotados (2/3)')).toBeInTheDocument()
  })
})

describe('Mi cuenta', () => {
  it('muestra mis próximos eventos', async () => {
    comoJugador()
    const { qc } = renderizarEn(RUTA)
    await userEvent.click(await screen.findByRole('button', { name: 'Anotarme' }))
    await screen.findByText('Estás anotado')
    qc.clear()
    document.body.innerHTML = ''
    renderizarEn('/cuenta')
    const mias = await screen.findByRole('region', { name: 'Mis eventos' })
    expect(mias).toHaveTextContent(EVENTO_PROXIMA.tienda)
  })
})

describe('Deck list (B8)', () => {
  it('el jugador anotado pega su lista y queda guardada', async () => {
    EVENTO_PROXIMA.pideLista = true
    try {
      comoJugador()
      renderizarEn(RUTA)
      const seccion = await screen.findByRole('region', { name: 'Inscripción' })
      expect(within(seccion).queryByRole('form', { name: 'Mi deck list' })).not.toBeInTheDocument()
      await userEvent.click(await within(seccion).findByRole('button', { name: 'Anotarme' }))
      const form = await within(seccion).findByRole('form', { name: 'Mi deck list' })
      await userEvent.type(within(form).getByLabelText('Mi deck list'), 'Subtipos: DEMONIO INSECTO{enter}CONSQUITO x4')
      await userEvent.click(within(form).getByRole('button', { name: 'Guardar lista' }))
      expect(await within(form).findByRole('status')).toHaveTextContent('Lista guardada.')
      expect(within(form).getByText(/La ven el juez y tu rival/)).toBeInTheDocument()
    } finally {
      EVENTO_PROXIMA.pideLista = false
    }
  })
})
