// El dueño invita a alguien al equipo (/admin/tienda/equipo/sumar) con su email, su usuario y qué va a poder hacer.

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useEquipo, useInvitar } from '../../api/consultas'
import { ROLES } from '../../api/permisos'
import type { RolTienda } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { ALERTA, BOTON_PRINCIPAL, TITULO } from '../../ui/clases'
import { Volver } from '../../ui/Volver'
import { ElegirRol } from './ElegirRol'
import { Falla } from './piezas'
import { useQuien } from './useQuien'

export function Invitar() {
  useTitulo('Sumar a alguien')
  const navegar = useNavigate()
  const equipo = useEquipo().data
  const invitar = useInvitar()
  const [rol, setRol] = useState<RolTienda>('JUEZ')
  const [intento, setIntento] = useState(false)
  const { campos, email, username, valido } = useQuien(null, intento)
  const es = (x: { username: string; email: string | null }) => x.email === email || x.username.toLowerCase() === username.toLowerCase()
  const repetido = !valido ? '' : equipo?.miembros.some(es) ? 'Ya está en el equipo.' : equipo?.invitaciones.some(es) ? 'Ya le mandaste una invitación.' : ''

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (!valido || repetido) return
    invitar.mutate({ email, username, rol }, {
      onSuccess: () => void navegar('..', { relative: 'path', state: { aviso: `Le mandamos la invitación a ${email}.` } }),
    })
  }
  return (
    <div className="max-w-[520px] flex flex-col gap-6.5">
      <header className="flex flex-col gap-2">
        <div className="pb-1.5"><Volver to=".." /></div>
        <h1 className={TITULO}>Sumar a alguien</h1>
      </header>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-6">
        {campos}
        <ElegirRol valor={rol} cambiar={setRol}>{ROLES[rol].ayuda}</ElegirRol>
        {intento && repetido && <p role="alert" className={ALERTA}>{repetido}</p>}
        <button type="submit" disabled={invitar.isPending} className={`${BOTON_PRINCIPAL} md:self-start`}>Mandar invitación</button>
        <Falla error={invitar.error} />
        <p className="text-sm text-on-surface-variant">Le llega un mail y entra al equipo cuando acepta. Si no tiene cuenta, primero la termina.</p>
      </form>
    </div>
  )
}
