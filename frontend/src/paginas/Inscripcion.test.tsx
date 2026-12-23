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
    const panel = renderizarEn(`/admin/tienda/eventos/${EVENTO_PROXIMA.id}/sumar`)
    await userEvent.type(await screen.findByRole('textbox', { name: 'Email' }), 'pepe@mail.com')
    await userEvent.type(screen.getByRole('textbox', { name: 'Nombre de usuario' }), 'pepe')
    await userEvent.click(screen.getByRole('button', { name: 'Sumar al evento' }))
    await screen.findByText('2 de 2 anotados')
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

describe('Enviar mazo (B8)', () => {
  it('desde el mail sin la sesión abierta, entra y vuelve al mazo', async () => {
    const { router } = renderizarEn(`${RUTA}/mazo`)
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    expect(router.state.location.state).toEqual({ volverA: `${RUTA}/mazo` })
  })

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
