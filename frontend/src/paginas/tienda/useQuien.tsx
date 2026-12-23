// Email y usuario de a quién suma la tienda, a un evento o al equipo: si el email ya tiene cuenta, el usuario se completa solo.

import { useState } from 'react'
import { useCuentaDe } from '../../api/consultas'
import { useDemorado } from '../../ui/useDemorado'
import { CampoTexto } from '../cuenta/piezas'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** @param evento null si es para el equipo */
export function useQuien(evento: number | null, mostrarErrores: boolean) {
  const [email, setEmail] = useState('')
  const [usuario, setUsuario] = useState('')
  const mail = email.trim().toLowerCase()
  const buscado = useDemorado(EMAIL.test(mail) ? mail : '', 400)
  const suya = useCuentaDe(evento, buscado).data
  const tiene = buscado === mail ? suya ?? undefined : undefined
  const username = (tiene ?? usuario).trim()

  const errorEmail = EMAIL.test(mail) ? undefined : 'Escribí un email válido.'
  const errorUsuario = !username ? 'Escribí el nombre de usuario.'
    : !/^[\w.-]+$/.test(username) ? 'Solo letras, números, punto o guion.'
      : username.length < 3 ? 'Tiene que tener 3 letras o más.' : undefined
  const campos = (
    <>
      <div className="flex flex-col gap-1.5">
        <CampoTexto etiqueta="Email" tipo="email" valor={email} cambiar={setEmail} autoComplete="off" error={mostrarErrores ? errorEmail : undefined} />
        {tiene && <span role="status" className="text-sm text-primary">Ya tiene cuenta.</span>}
      </div>
      <CampoTexto etiqueta="Nombre de usuario" valor={tiene ?? usuario} cambiar={setUsuario} autoComplete="off" maxLength={50} error={mostrarErrores ? errorUsuario : undefined} />
    </>
  )
  return { campos, email: mail, username, tiene: !!tiene, valido: !errorEmail && !errorUsuario }
}
