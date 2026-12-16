// Crear una cuenta de jugador: nombre y apellido, usuario, email y contraseña. Queda sin confirmar
// hasta abrir el link del mail.

import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { useRegistrar, useReenviarConfirmacion } from '../../api/consultas'
import { useHaySesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { EntrarConGoogle } from './EntrarConGoogle'
import { AvisoOk, BotonCuenta, CampoClave, CampoTexto, ErrorFormulario, PantallaCuenta } from './piezas'
import { erroresDe, problemaClave } from './validar'

const USUARIO_VALIDO = /^[A-Za-z0-9._-]{3,50}$/

export function Registro() {
  useTitulo('Crear cuenta')
  const haySesion = useHaySesion()
  const registrar = useRegistrar()
  const reenviar = useReenviarConfirmacion()
  const [nombre, setNombre] = useState('')
  const [usuario, setUsuario] = useState('')
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [intento, setIntento] = useState(false)

  if (haySesion) return <Navigate to="/cuenta" replace />

  if (registrar.isSuccess) {
    const mail = registrar.data.email
    return (
      <PantallaCuenta titulo="Revisá tu email" bajada={<>Te mandamos un mail a <strong className="text-on-surface">{mail}</strong> con un link para confirmar tu cuenta. Vence en 24 horas.</>}>
        <p className="font-body-md text-body-md text-on-surface-variant">Si no llega en unos minutos, fijate en spam o pedí que te lo mandemos de nuevo.</p>
        {reenviar.isSuccess ? <AvisoOk>Listo, te lo mandamos de nuevo.</AvisoOk> : <ErrorFormulario error={reenviar.error} />}
        <BotonCuenta type="button" icono="forward_to_inbox" ocupado={reenviar.isPending} disabled={reenviar.isSuccess}
          onClick={() => reenviar.mutate(mail)}>
          Reenviar el mail
        </BotonCuenta>
        <Link to="/entrar" className="font-body-md text-body-md text-secondary hover:underline">Ya la confirmé: entrar</Link>
      </PantallaCuenta>
    )
  }

  const del = erroresDe(registrar.error)
  const errores = {
    nombre: intento && nombre.trim().length < 3 ? 'Poné tu nombre y apellido' : del.nombre,
    usuario: intento && !USUARIO_VALIDO.test(usuario.trim()) ? 'Entre 3 y 50 letras, números, punto, guion o guion bajo' : del.username,
    email: intento && !/^\S+@\S+\.\S+$/.test(email.trim()) ? 'No es un email válido' : del.email,
    clave: (intento ? problemaClave(clave) : null) ?? del.password,
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (nombre.trim().length < 3 || !USUARIO_VALIDO.test(usuario.trim()) || !/^\S+@\S+\.\S+$/.test(email.trim()) || problemaClave(clave)) return
    registrar.mutate({ nombre: nombre.trim(), username: usuario.trim(), email: email.trim(), password: clave })
  }

  return (
    <PantallaCuenta titulo="Crear cuenta" bajada="Para anotarte en los eventos y seguir tus resultados.">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-space-md">
        <CampoTexto etiqueta="Nombre y apellido" valor={nombre} cambiar={setNombre} autoComplete="name" maxLength={120} error={errores.nombre} />
        <CampoTexto etiqueta="Usuario" valor={usuario} cambiar={setUsuario} autoComplete="username" maxLength={50}
          ayuda="Letras, números, punto o guion. Lo ven los demás." error={errores.usuario} />
        <CampoTexto etiqueta="Email" tipo="email" valor={email} cambiar={setEmail} autoComplete="email" maxLength={254}
          ayuda="Te llega un link para confirmar la cuenta." error={errores.email} />
        <CampoClave valor={clave} cambiar={setClave} autoComplete="new-password" ayuda="Mínimo 8 caracteres, con letras y números."
          error={errores.clave} />
        <ErrorFormulario error={registrar.error} />
        <BotonCuenta icono="person_add" ocupado={registrar.isPending}>Crear cuenta</BotonCuenta>
      </form>
      <EntrarConGoogle texto="signup_with" />
      <p className="font-body-md text-body-md text-on-surface-variant">
        ¿Ya tenés cuenta? <Link to="/entrar" className="text-secondary hover:underline">Entrá</Link>
      </p>
    </PantallaCuenta>
  )
}
