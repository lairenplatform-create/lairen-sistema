import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { leerSesion } from '../../api/sesion'
import { CODIGO_VALIDO, CUENTA_DE_EJEMPLO } from '../../mocks/handlers'
import { renderizarEn } from '../../test/renderizar'
import { entrarComo } from '../../test/sesiones'

vi.mock('../../ui/achicarFoto', () => ({ achicarFoto: async (f: File) => f })) // jsdom no tiene canvas

const expira = () => new Date(Date.now() + 3_600_000).toISOString()
const comoJugador = () => entrarComo('JUGADOR', { token: 'token-de-jugador', expiraEn: expira(), usuario: 'juanp', nombre: 'Juan Pérez' })

describe('Crear cuenta', () => {
  it('valida antes de mandar y después pide revisar el email', async () => {
    renderizarEn('/registro')
    const form = await screen.findByRole('region', { name: 'Crear cuenta' })
    await userEvent.type(within(form).getByLabelText('Nombre y apellido'), 'Ana Gómez')
    await userEvent.type(within(form).getByLabelText('Usuario'), 'ana g')
    await userEvent.type(within(form).getByLabelText('Email'), 'Ana@Mail.com')
    await userEvent.type(within(form).getByLabelText('Contraseña'), 'sololetras')
    await userEvent.click(within(form).getByRole('button', { name: 'Crear cuenta' }))
    expect(within(form).getByLabelText('Usuario')).toHaveAccessibleDescription(/Entre 3 y 50 letras/)
    expect(within(form).getByLabelText('Contraseña')).toHaveAccessibleDescription('Tiene que tener letras y números')

    await userEvent.clear(within(form).getByLabelText('Usuario'))
    await userEvent.type(within(form).getByLabelText('Usuario'), 'anag')
    await userEvent.clear(within(form).getByLabelText('Contraseña'))
    await userEvent.type(within(form).getByLabelText('Contraseña'), 'clave-segura-1')
    await userEvent.click(within(form).getByRole('button', { name: 'Crear cuenta' }))

    const listo = await screen.findByRole('region', { name: 'Revisá tu email' })
    expect(listo).toHaveTextContent('Te mandamos un mail a ana@mail.com')
    await userEvent.click(within(listo).getByRole('button', { name: 'Reenviar el mail' }))
    expect(await within(listo).findByRole('status')).toHaveTextContent('te lo mandamos de nuevo')
  })

  it('el botón de ver muestra la contraseña', async () => {
    renderizarEn('/registro')
    const clave = await screen.findByLabelText('Contraseña')
    expect(clave).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Ver contraseña' }))
    expect(clave).toHaveAttribute('type', 'text')
    await userEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(clave).toHaveAttribute('type', 'password')
  })

  it('muestra el error del back si el usuario ya existe', async () => {
    renderizarEn('/registro')
    const form = await screen.findByRole('region', { name: 'Crear cuenta' })
    await userEvent.type(within(form).getByLabelText('Nombre y apellido'), 'Juan Otro')
    await userEvent.type(within(form).getByLabelText('Usuario'), 'JuanP')
    await userEvent.type(within(form).getByLabelText('Email'), 'otro@mail.com')
    await userEvent.type(within(form).getByLabelText('Contraseña'), 'clave-segura-1')
    await userEvent.click(within(form).getByRole('button', { name: 'Crear cuenta' }))
    expect(await within(form).findByRole('alert')).toHaveTextContent('El usuario JuanP ya está en uso')
  })
})

describe('Entrar', () => {
  it('el jugador entra con su email y va a su cuenta', async () => {
    const { router } = renderizarEn('/entrar')
    await userEvent.type(await screen.findByLabelText('Usuario o email'), CUENTA_DE_EJEMPLO.email)
    await userEvent.type(screen.getByLabelText('Contraseña'), 'clave-segura-1')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/cuenta'))
    await userEvent.click(await screen.findByRole('button', { name: 'Mi cuenta' }))
    await userEvent.click(screen.getByRole('link', { name: /^Mis datos/ }))
    expect(await screen.findByDisplayValue(CUENTA_DE_EJEMPLO.email)).toBeInTheDocument()
    expect(leerSesion()?.rol).toBe('JUGADOR')
  })

  it('una tienda que entra por acá va a su panel', async () => {
    const { router } = renderizarEn('/entrar')
    await userEvent.type(await screen.findByLabelText('Usuario o email'), 'antigua')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'clave-segura-1')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/tienda/resumen'))
  })

  it('sin confirmar el email ofrece reenviar el mail', async () => {
    renderizarEn('/entrar')
    await userEvent.type(await screen.findByLabelText('Usuario o email'), 'sinconfirmar')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'clave-segura-1')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Todavía no confirmaste tu email')
    await userEvent.click(screen.getByRole('button', { name: 'Reenviar el mail' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Te mandamos otro mail a sin@mail.com')
  })

  it('con la contraseña mala lo dice sin más detalles', async () => {
    renderizarEn('/entrar')
    await userEvent.type(await screen.findByLabelText('Usuario o email'), 'juanp')
    await userEvent.type(screen.getByLabelText('Contraseña'), 'mala')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El usuario o la contraseña no son correctos.')
  })
})

describe('Links de los mails', () => {
  it('confirmar la cuenta la deja logueada en su cuenta', async () => {
    const { router } = renderizarEn(`/cuenta/confirmar?codigo=${CODIGO_VALIDO}`)
    await waitFor(() => expect(router.state.location.pathname).toBe('/cuenta'))
    expect(await screen.findByText(/Tu email quedó confirmado/)).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Ficha' })).toBeInTheDocument() // Usuario es mi perfil
  })

  it('un link de confirmación que no sirve deja pedir otro', async () => {
    renderizarEn('/cuenta/confirmar?codigo=viejo')
    expect(await screen.findByRole('alert')).toHaveTextContent('El link para confirmar no sirve')
    await userEvent.type(screen.getByLabelText('Tu email'), 'ana@mail.com')
    await userEvent.click(screen.getByRole('button', { name: 'Mandar link nuevo' }))
    expect(await screen.findByRole('status')).toHaveTextContent('te llegó un link nuevo')
  })

  it('me olvidé la contraseña: responde igual tenga o no cuenta', async () => {
    renderizarEn('/cuenta/olvide')
    await userEvent.type(await screen.findByLabelText('Email'), 'quien@mail.com')
    await userEvent.click(screen.getByRole('button', { name: 'Mandar link' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Si quien@mail.com tiene una cuenta, te llegó un mail')
  })

  it('elige la contraseña nueva y queda logueado', async () => {
    const { router } = renderizarEn(`/cuenta/nueva-clave?codigo=${CODIGO_VALIDO}`)
    await userEvent.type(await screen.findByLabelText('Contraseña nueva'), 'corta')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar y entrar' }))
    expect(screen.getByLabelText('Contraseña nueva')).toHaveAccessibleDescription('Tiene que tener al menos 8 caracteres')
    await userEvent.clear(screen.getByLabelText('Contraseña nueva'))
    await userEvent.type(screen.getByLabelText('Contraseña nueva'), 'nueva-clave-2')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar y entrar' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/cuenta'))
    expect(await screen.findByText(/Contraseña cambiada/)).toBeInTheDocument()
  })
})

describe('Mi cuenta', () => {
  it('sin sesión manda a entrar', async () => {
    const { router } = renderizarEn('/cuenta')
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
  })

  it('guarda mis datos y avisa que falta confirmar el email nuevo', async () => {
    comoJugador()
    const { router } = renderizarEn('/cuenta')
    await userEvent.click(await screen.findByRole('button', { name: 'Mi cuenta' }))
    await userEvent.click(screen.getByRole('link', { name: /^Mis datos/ }))
    const form = await screen.findByRole('form', { name: 'Mis datos' })
    expect(within(form).getByLabelText('Usuario')).toHaveValue(CUENTA_DE_EJEMPLO.username)
    await userEvent.clear(within(form).getByLabelText('Email'))
    await userEvent.type(within(form).getByLabelText('Email'), 'nuevo@mail.com')
    await userEvent.selectOptions(within(form).getByLabelText('Dónde jugás'), 'Córdoba')
    await userEvent.click(within(form).getByRole('button', { name: 'Guardar cambios' }))
    expect(await within(form).findByRole('status')).toHaveTextContent('Cambios guardados. Te mandamos un link a nuevo@mail.com')
    expect(within(form).getByLabelText('Email')).toHaveValue(CUENTA_DE_EJEMPLO.email) // sigue el de siempre hasta confirmar
    expect(within(form).getByLabelText('Dónde jugás')).toHaveValue('Córdoba')

    await userEvent.click(screen.getByRole('link', { name: /Volver/ })) // vuelve a la pestaña de la que salió
    expect(await screen.findByRole('button', { name: 'Mi cuenta' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    expect(leerSesion()).toBeNull()
  })

  it('elige y saca su foto', async () => {
    comoJugador()
    renderizarEn('/cuenta/datos')
    await userEvent.upload(await screen.findByLabelText('Elegir foto'), new File(['x'], 'yo.jpg', { type: 'image/jpeg' }))
    await userEvent.click(await screen.findByRole('button', { name: 'Sacarla' }))
    expect(await screen.findByLabelText('Elegir foto')).toBeInTheDocument()
  })

  it('cambia la contraseña', async () => {
    comoJugador()
    renderizarEn('/cuenta/clave')
    const form = await screen.findByRole('form', { name: 'Cambiar contraseña' })
    await userEvent.type(within(form).getByLabelText('Contraseña actual'), 'mala')
    await userEvent.type(within(form).getByLabelText('Contraseña nueva'), 'nueva-clave-2')
    await userEvent.click(within(form).getByRole('button', { name: 'Cambiar contraseña' }))
    expect(await within(form).findByRole('alert')).toHaveTextContent('La contraseña actual no es correcta')

    await userEvent.clear(within(form).getByLabelText('Contraseña actual'))
    await userEvent.type(within(form).getByLabelText('Contraseña actual'), 'clave-segura-1')
    await userEvent.click(within(form).getByRole('button', { name: 'Cambiar contraseña' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Contraseña cambiada')
  })

  it('en Privacidad elige qué se ve y puede borrar su cuenta, confirmando', async () => {
    comoJugador()
    const { router } = renderizarEn('/cuenta/privacidad')
    const rivales = await screen.findByRole('switch', { name: 'Mostrar mis rivales' })
    expect(rivales).toBeChecked()
    await userEvent.click(rivales)
    await waitFor(() => expect(rivales).toBeEnabled())
    expect(rivales).not.toBeChecked()
    expect(screen.getByRole('switch', { name: 'Mostrar mis resultados' })).toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: 'Borrar mi cuenta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Me quedo' }))
    expect(leerSesion()).not.toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Borrar mi cuenta' }))
    await userEvent.click(screen.getByRole('button', { name: 'Sí, borrarla' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    expect(leerSesion()).toBeNull()
  })

  it('un jugador no entra al panel: vuelve a su cuenta', async () => {
    comoJugador()
    const { router } = renderizarEn('/admin/eventos')
    await waitFor(() => expect(router.state.location.pathname).toBe('/cuenta'))
  })

  it('el header muestra "Entrar" sin sesión y el usuario con sesión', async () => {
    renderizarEn('/')
    expect((await screen.findAllByRole('link', { name: 'Entrar' }))[0]).toHaveAttribute('href', '/entrar')
  })

  it('con sesión de jugador el header lleva a su cuenta', async () => {
    comoJugador()
    renderizarEn('/')
    expect((await screen.findAllByRole('link', { name: 'Mi cuenta' }))[0]).toHaveAttribute('href', '/cuenta')
  })
})
