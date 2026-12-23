// La tienda suma a alguien a un evento con su email y su usuario. Si no tiene cuenta, le llega un mail para terminarla.

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useAgregarALista, useListaEvento } from '../../api/consultas'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { BOTON_PRINCIPAL, TITULO } from '../../ui/clases'
import { Volver } from '../../ui/Volver'
import { Falla } from './piezas'
import { useQuien } from './useQuien'

export function Sumar() {
  useTitulo('Sumar a alguien')
  const id = useIdParam('eventoId') ?? 0
  const navegar = useNavigate()
  const lista = useListaEvento(id).data
  const sumar = useAgregarALista(id)
  const [intento, setIntento] = useState(false)
  const { campos, email, username, tiene, valido } = useQuien(id, intento)

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (!valido) return
    sumar.mutate({ email, username }, {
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
        {campos}
        <button type="submit" disabled={sumar.isPending} className={`${BOTON_PRINCIPAL} md:self-start`}>Sumar al evento</button>
        <Falla error={sumar.error} />
        <p className="text-sm text-on-surface-variant">Si todavía no tiene cuenta, le llega un mail para terminarla.</p>
      </form>
    </div>
  )
}
