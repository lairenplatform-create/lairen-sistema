// Entrar: el login de todos (jugadores con usuario o email; también tiendas, jueces y admins, que
// después van a su panel). Si el jugador no confirmó el email, ofrece reenviarle el mail.

import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../../api/cliente'
import { useLogin, useReenviarConfirmacion } from '../../api/consultas'
import { useSesion } from '../../api/useSesion'
import { destinoAlEntrar, INICIO_PANEL } from '../../layout/panel'
import { leerSesion } from '../../api/sesion'
import { useTitulo } from '../../layout/useTitulo'
import { EntrarConGoogle } from './EntrarConGoogle'
import { AvisoOk, BotonCuenta, CampoClave, CampoTexto, ErrorFormulario, PantallaCuenta } from './piezas'

export function Entrar() {
  useTitulo('Entrar')
  const sesion = useSesion()
  const navegar = useNavigate()
  const volverA = (useLocation().state as { volverA?: string } | null)?.volverA
  const login = useLogin()
  const reenviar = useReenviarConfirmacion()
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')

  if (sesion && !login.isSuccess) return <Navigate to={volverA ?? INICIO_PANEL[sesion.rol]} replace />

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    reenviar.reset()
    login.mutate({ usuario: usuario.trim(), clave }, {
      // el modo con el que entró lo eligió guardarSesion (el último que usó, o jugador)
      onSuccess: () => navegar(destinoAlEntrar(leerSesion()?.rol ?? 'JUGADOR', volverA), { replace: true }),
    })
  }
  const sinConfirmar = login.error instanceof ApiError && login.error.codigo === 'EMAIL_SIN_CONFIRMAR' ? login.error : null
  const error = login.error instanceof ApiError && login.error.status === 401
    ? new ApiError(401, 'No autorizado', 'El usuario o la contraseña no son correctos.')
    : login.error

  return (
    <PantallaCuenta portada titulo="Entrar" bajada="Con tu usuario o tu email.">
      <form onSubmit={enviar} className="flex flex-col gap-space-md">
        <CampoTexto etiqueta="Usuario o email" valor={usuario} cambiar={setUsuario} autoComplete="username" required maxLength={254} />
        <CampoClave valor={clave} cambiar={setClave} autoComplete="current-password" />
        <Link to="/cuenta/olvide" className="self-start text-[15px] text-primary underline hover:text-primary-fixed">Me olvidé la contraseña</Link>
        {sinConfirmar ? (
          <div className="flex flex-col gap-space-sm">
            {reenviar.isSuccess
              ? <AvisoOk>Te mandamos otro mail a <strong>{sinConfirmar.problema.email}</strong>. Abrí el link para confirmar tu cuenta.</AvisoOk>
              : <ErrorFormulario error={reenviar.error ?? sinConfirmar} />}
            {!reenviar.isSuccess && (
              <BotonCuenta type="button" ocupado={reenviar.isPending}
                onClick={() => reenviar.mutate(sinConfirmar.problema.email ?? '')}>
                Reenviar el mail
              </BotonCuenta>
            )}
          </div>
        ) : (
          <ErrorFormulario error={error} />
        )}
        <BotonCuenta ocupado={login.isPending}>Entrar</BotonCuenta>
      </form>
      <EntrarConGoogle volverA={volverA} />
      <p className="font-body-md text-body-md text-on-surface-variant">
        ¿No tenés cuenta? <Link to="/registro" className="text-primary underline hover:text-primary-fixed">Creá una</Link>
      </p>
      <p className="text-sm text-outline">
        <Link to="/terminos" className="inline-flex items-center min-h-11 underline hover:text-on-surface">Términos y condiciones</Link> · <Link to="/privacidad" className="inline-flex items-center min-h-11 underline hover:text-on-surface">Política de privacidad</Link>
      </p>
    </PantallaCuenta>
  )
}
