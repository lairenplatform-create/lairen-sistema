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
    expect(seccion).toHaveTextContent('1 de 2 anotadosQueda 1 lugar')
    expect(within(seccion).getByRole('list', { name: 'Jugadores' })).toHaveTextContent('Ana Gómez')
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
    expect(within(seccion).getByRole('list', { name: 'Jugadores' })).toHaveTextContent('Vos')
    expect(within(seccion).getByText('Lleno')).toBeInTheDocument()

    await userEvent.click(within(seccion).getByRole('button', { name: 'Bajarme' }))
    await userEvent.click(within(seccion).getByRole('button', { name: 'Sí, bajarme' }))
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
    await userEvent.click(await within(seccion).findByRole('button', { name: 'Sumarme a la espera' }))
    expect(await within(seccion).findByRole('status')).toHaveTextContent('Estás 1.º en la espera')
    expect(within(seccion).getByRole('list', { name: 'En espera, por orden' })).toHaveTextContent('1.ºVos')
  })
})

describe('La lista del evento en el panel de la tienda', () => {
  it('crea un evento nuevo y va a su lista', async () => {
    comoTienda()
    const { router } = renderizarEn('/admin/tienda/eventos/nuevo')
    const tarjeta = await screen.findByRole('region', { name: 'Nuevo evento' })
    expect(within(tarjeta).queryByLabelText('Tipo')).not.toBeInTheDocument() // una tienda solo arma torneos
    await userEvent.type(within(tarjeta).getByLabelText(/Día y hora/), '2026-12-20T19:00')
    await userEvent.type(within(tarjeta).getByLabelText(/Cupo/), '16')
    await userEvent.click(within(tarjeta).getByRole('button', { name: 'Crear torneo' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/eventos/95'))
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
    await userEvent.click(screen.getByRole('button', { name: 'Editar' }))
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

describe('Enviar mazo (B8)', () => {
  it('el jugador anotado pega su mazo y queda enviado', async () => {
    EVENTO_PROXIMA.pideLista = true
    try {
      comoJugador()
      const { router } = renderizarEn(RUTA)
      const seccion = await screen.findByRole('region', { name: 'Inscripción' })
      expect(within(seccion).queryByRole('link', { name: 'Enviar mazo' })).not.toBeInTheDocument()
      await userEvent.click(await within(seccion).findByRole('button', { name: 'Anotarme' }))
      await userEvent.click(await within(seccion).findByRole('link', { name: 'Enviar mazo' }))
      await userEvent.click(await screen.findByRole('button', { name: 'Enviar mazo' }))
      expect(screen.getByRole('alert')).toHaveTextContent('Pegá tu mazo antes de enviarlo.')
      await userEvent.type(screen.getByLabelText('Pegá tu mazo'), 'Reino: (total: 45){enter}CONSQUITO x4{enter}2 Otra carta')
      expect(screen.getByRole('status')).toHaveTextContent('6 cartas')
      await userEvent.click(screen.getByRole('button', { name: 'Enviar mazo' }))
      expect(await screen.findByText('Mazo enviado')).toHaveTextContent('6 cartas')
      expect(router.state.location.pathname).toBe(RUTA)
    } finally {
      EVENTO_PROXIMA.pideLista = false
    }
  })
})
