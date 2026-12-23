// La tienda suma a alguien a un evento con su email y su usuario. Si no tiene cuenta, le llega un mail para terminarla.

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useAgregarALista, useCuentaDe, useListaEvento } from '../../api/consultas'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { BOTON_PRINCIPAL, TITULO } from '../../ui/clases'
import { useDemorado } from '../../ui/useDemorado'
import { Volver } from '../../ui/Volver'
import { CampoTexto } from '../cuenta/piezas'
import { Falla } from './piezas'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function Sumar() {
  useTitulo('Sumar a alguien')
  const id = useIdParam('eventoId') ?? 0
  const navegar = useNavigate()
  const lista = useListaEvento(id).data
  const sumar = useAgregarALista(id)
  const [email, setEmail] = useState('')
  const [usuario, setUsuario] = useState('')
  const [intento, setIntento] = useState(false)
  const mail = email.trim().toLowerCase()
  const buscado = useDemorado(EMAIL.test(mail) ? mail : '', 400)
  const suya = useCuentaDe(id, buscado).data
  const tiene = buscado === mail ? suya ?? undefined : undefined
  const username = (tiene ?? usuario).trim()

  const errorEmail = EMAIL.test(mail) ? undefined : 'Escribí un email válido.'
  const errorUsuario = !username ? 'Escribí el nombre de usuario.'
    : !/^[\w.-]+$/.test(username) ? 'Solo letras, números, punto o guion.'
      : username.length < 3 ? 'Tiene que tener 3 letras o más.' : undefined

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (errorEmail || errorUsuario) return
    sumar.mutate({ email: mail, username }, {
      onSuccess: () => void navegar('..', { relative: 'path', state: { aviso: tiene ? `Sumaste a ${username}.` : `Sumaste a ${username}. Le mandamos un mail para terminar su cuenta.` } }),
    })
  }
  return (
    <div className="max-w-[520px] flex flex-col gap-6.5">
      <header className="flex flex-col gap-2">
        <div className="pb-1.5"><Volver to=".." /></div>
        <span className="text-[15px] leading-[22px] text-primary-fixed">{lista?.evento.nombre}</span>
        <h1 className={TITULO}>Sumar a alguien</h1>
      </header>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <CampoTexto etiqueta="Email" tipo="email" valor={email} cambiar={setEmail} autoComplete="off" error={intento ? errorEmail : undefined} />
          {tiene && <span role="status" className="text-sm text-primary">Ya tiene cuenta.</span>}
        </div>
        <CampoTexto etiqueta="Nombre de usuario" valor={tiene ?? usuario} cambiar={setUsuario} autoComplete="off" maxLength={50} error={intento ? errorUsuario : undefined} />
        <button type="submit" disabled={sumar.isPending} className={`${BOTON_PRINCIPAL} md:self-start`}>Sumar al evento</button>
        <Falla error={sumar.error} />
        <p className="text-sm text-on-surface-variant">Si todavía no tiene cuenta, le llega un mail para terminarla.</p>
      </form>
    </div>
  )
}
