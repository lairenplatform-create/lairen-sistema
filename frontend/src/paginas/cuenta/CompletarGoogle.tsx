// Primera vez con Google: elegir nombre y apellido (precargado con el de Google) y usuario. La cuenta
// se crea recién acá, ya confirmada.

import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useCompletarGoogle } from '../../api/consultas'
import type { RegistroGoogle } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Acepto, BotonCuenta, CampoTexto, ErrorFormulario, PantallaCuenta } from './piezas'
import { erroresDe } from './validar'

const USUARIO_VALIDO = /^[A-Za-z0-9._-]{3,50}$/

export function CompletarGoogle() {
  useTitulo('Completar cuenta')
  const estado = useLocation().state as { registro?: RegistroGoogle; volverA?: string } | null
  const registro = estado?.registro
  if (!registro) {
    return (
      <PantallaCuenta titulo="Volvé a entrar con Google">
        <p className="font-body-md text-body-md text-on-surface-variant">Para crear tu cuenta con Google, tocá de nuevo el botón.</p>
        <Link to="/entrar" className="font-body-md text-body-md text-primary underline hover:text-primary-fixed">Ir a entrar</Link>
      </PantallaCuenta>
    )
  }
  return <Formulario registro={registro} volverA={estado?.volverA} />
}

function Formulario({ registro, volverA }: { registro: RegistroGoogle; volverA?: string }) {
  const navegar = useNavigate()
  const completar = useCompletarGoogle()
  const [nombre, setNombre] = useState(registro.nombreSugerido ?? '')
  const [usuario, setUsuario] = useState('')
  const [acepta, setAcepta] = useState(false)
  const [intento, setIntento] = useState(false)

  if (completar.isSuccess) return <Navigate to={volverA ?? '/cuenta'} replace state={{ bienvenida: true }} />

  const del = erroresDe(completar.error)
  const errores = {
    nombre: intento && nombre.trim().length < 3 ? 'Poné tu nombre y apellido' : del.nombre,
    usuario: intento && !USUARIO_VALIDO.test(usuario.trim()) ? 'Entre 3 y 50 letras, números, punto, guion o guion bajo' : del.username,
  }
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (nombre.trim().length < 3 || !USUARIO_VALIDO.test(usuario.trim()) || !acepta) return
    completar.mutate({ permiso: registro.permiso, nombre: nombre.trim(), username: usuario.trim() })
  }
  const vencido = completar.error && /15 minutos|Volvé a tocar/.test((completar.error as Error).message)

  return (
    <PantallaCuenta titulo="Último paso" bajada={<>Entraste con Google como <strong className="text-on-surface">{registro.email}</strong>. Elegí cómo te van a ver en el torneo.</>}>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-space-md">
        <CampoTexto etiqueta="Nombre y apellido" valor={nombre} cambiar={setNombre} autoComplete="name" maxLength={120} error={errores.nombre} />
        <CampoTexto etiqueta="Usuario" valor={usuario} cambiar={setUsuario} autoComplete="username" maxLength={50} autoFocus
          ayuda="Letras, números, punto o guion. Lo ven los demás." error={errores.usuario} />
        <Acepto valor={acepta} cambiar={setAcepta} intento={intento} />
        <ErrorFormulario error={completar.error} />
        {vencido
          ? <BotonCuenta type="button" onClick={() => navegar('/entrar')}>Volver a entrar</BotonCuenta>
          : <BotonCuenta ocupado={completar.isPending}>Crear mi cuenta</BotonCuenta>}
      </form>
    </PantallaCuenta>
  )
}
