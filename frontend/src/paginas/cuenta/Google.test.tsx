import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { leerSesion } from '../../api/sesion'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

/**
 * Simula el script de Google: renderButton dibuja un botón que, al tocarlo, le pasa al callback la
 * credencial que diga el test (como si el usuario hubiera elegido su cuenta).
 */
function simularGoogle(credencial: string) {
  let callback: ((r: { credential: string }) => void) | null = null
  window.google = {
    accounts: {
      id: {
        initialize: (o) => {
          callback = o.callback
        },
        renderButton: (elemento) => {
          const boton = document.createElement('button')
          boton.type = 'button'
          boton.textContent = 'Continuar con Google'
          boton.onclick = () => callback?.({ credential: credencial })
          elemento.replaceChildren(boton)
        },
      },
    },
  }
}

describe('Entrar con Google', () => {
  beforeEach(() => vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'cliente.apps.googleusercontent.com'))
  afterEach(() => {
    vi.unstubAllEnvs()
    delete window.google
  })

  it('si ya tiene cuenta, entra directo a su cuenta', async () => {
    simularGoogle('google-existente')
    const { router } = renderizarEn('/entrar')
    await userEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/cuenta'))
    expect(leerSesion()?.rol).toBe('JUGADOR')
  })

  it('la primera vez pide nombre (precargado) y usuario, y crea la cuenta', async () => {
    simularGoogle('google-nuevo')
    const { router } = renderizarEn('/registro')
    await userEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/registro/google'))

    const form = await screen.findByRole('region', { name: 'Último paso' })
    expect(form).toHaveTextContent('Entraste con Google como nueva@gmail.com')
    expect(screen.getByLabelText('Nombre y apellido')).toHaveValue('Nueva Persona')

    await userEvent.type(screen.getByLabelText('Usuario'), 'juanp')
    await userEvent.click(screen.getByRole('button', { name: 'Crear mi cuenta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El usuario juanp ya está en uso')

    await userEvent.clear(screen.getByLabelText('Usuario'))
    await userEvent.type(screen.getByLabelText('Usuario'), 'nuevap')
    await userEvent.click(screen.getByRole('button', { name: 'Crear mi cuenta' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/cuenta'))
    expect(leerSesion()?.usuario).toBe('nuevap')
  })

  it('si Google no se pudo verificar, lo dice', async () => {
    simularGoogle('token-falso')
    renderizarEn('/entrar')
    await userEvent.click(await screen.findByRole('button', { name: 'Continuar con Google' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos verificar tu cuenta de Google')
  })

  it('sin pasar por Google, completar manda a entrar de nuevo', async () => {
    renderizarEn('/registro/google')
    expect(await screen.findByRole('region', { name: 'Volvé a entrar con Google' })).toBeInTheDocument()
  })
})

describe('Sin ID de cliente de Google', () => {
  it('no muestra el botón', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '')
    renderizarEn('/entrar')
    await screen.findByRole('region', { name: 'Entrar' })
    expect(screen.queryByTestId('boton-google')).not.toBeInTheDocument()
    vi.unstubAllEnvs()
  })
})

describe('Mi cuenta creada con Google', () => {
  it('sin contraseña ofrece pedir una en vez de cambiarla', async () => {
    entrarComo('JUGADOR', { token: 't', expiraEn: new Date(Date.now() + 3_600_000).toISOString() })
    const { servidor } = await import('../../test/servidor')
    const { http, HttpResponse } = await import('msw')
    const { url, CUENTA_DE_EJEMPLO } = await import('../../mocks/handlers')
    servidor.use(http.get(url('/api/cuenta'), () =>
      HttpResponse.json({ ...CUENTA_DE_EJEMPLO, conGoogle: true, tieneClave: false })))
    renderizarEn('/cuenta')
    await userEvent.click(await screen.findByRole('button', { name: 'Mi cuenta' }))
    await userEvent.click(screen.getByRole('button', { name: /^Mis datos/ }))
    expect(await screen.findByText('Google')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Me olvidé la contraseña' })).toHaveAttribute('href', '/cuenta/olvide')
    expect(screen.queryByRole('button', { name: 'Cambiar la contraseña' })).not.toBeInTheDocument()
  })
})
