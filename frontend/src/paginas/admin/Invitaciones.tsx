// Piezas de las invitaciones a un equipo (B2), las mismas en el panel del admin y en el de la tienda:
// el formulario para invitar y la lista de pendientes.

import { useState, type FormEvent } from 'react'
import { LISTA_ROLES, ROLES } from '../../api/permisos'
import type { InvitacionEquipo, NuevaInvitacion, RolTienda } from '../../api/tipos'
import { Icono } from '../../ui/Icono'
import { claseCampo } from './estilos'
import { BotonPrincipal, Campo, Tarjeta } from './piezas'

/** Lo que se avisa cuando sale una invitación. */
export function TextoInvitada({ i }: { i: InvitacionEquipo }) {
  return <>Invitamos a <strong>{i.nombre ?? i.username}</strong> al equipo de <strong>{i.tienda}</strong> como
    {' '}{ROLES[i.rol].nombre.toLowerCase()}. Le llegó un mail y la acepta desde su cuenta.</>
}

/**
 * Invitar por mail o usuario, con el rol. Con `tiendas` (admin) se elige además la tienda.
 * @param enviar recibe los datos y una función para limpiar el formulario si salió bien
 */
export function FormInvitar({ tiendas, enviando, enviar }: {
  tiendas?: { id: number; nombre: string }[]
  enviando: boolean
  enviar: (datos: NuevaInvitacion & { tiendaId: number | null }, limpiar: () => void) => void
}) {
  const [rol, setRol] = useState<RolTienda>('JUEZ')
  const [tiendaId, setTiendaId] = useState('')
  const [usuario, setUsuario] = useState('')

  const mandar = (e: FormEvent) => {
    e.preventDefault()
    enviar({ usuario: usuario.trim(), rol, tiendaId: tiendaId ? Number(tiendaId) : null }, () => setUsuario(''))
  }

  return (
    <Tarjeta titulo="Invitar al equipo" icono="person_add">
      <form onSubmit={mandar} className="flex flex-col gap-space-md">
        <Campo etiqueta="Mail o usuario" ayuda="Tiene que tener cuenta. Si no tiene, pedile que se registre primero.">
          <input value={usuario} onChange={(e) => setUsuario(e.target.value)} required maxLength={254} autoComplete="off"
            className={claseCampo()} />
        </Campo>
        {tiendas && (
          <Campo etiqueta="Tienda">
            <select value={tiendaId} onChange={(e) => setTiendaId(e.target.value)} required className={claseCampo()}>
              <option value="" disabled>Elegí la tienda…</option>
              {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
            </select>
          </Campo>
        )}
        <Campo etiqueta="Rol" ayuda={ROLES[rol].ayuda}>
          <select value={rol} onChange={(e) => setRol(e.target.value as RolTienda)} className={claseCampo()}>
            {LISTA_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].nombre}</option>)}
          </select>
        </Campo>
        <BotonPrincipal type="submit" icono="send" ocupado={enviando} disabled={!usuario.trim() || (!!tiendas && !tiendaId)}>
          Mandar invitación
        </BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

/** Las invitaciones pendientes; con `cancelar`, cada una tiene su botón. */
export function ListaInvitaciones({ invitaciones, cancelar }: {
  invitaciones: InvitacionEquipo[]
  cancelar?: (i: InvitacionEquipo) => void
}) {
  if (!invitaciones.length) return null
  return (
    <div className="flex flex-col gap-1">
      <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Invitaciones pendientes</span>
      <ul aria-label="Invitaciones pendientes" className="flex flex-col divide-y divide-surface-container">
        {invitaciones.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-space-sm py-2">
            <Icono nombre="schedule_send" className="text-outline" />
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="font-body-md text-body-md text-on-surface truncate">{i.nombre ?? i.username}</span>
              <span className="font-body-sm text-body-sm text-outline">
                {ROLES[i.rol].nombre} · {i.username}{i.invitadoPor ? ` · la mandó ${i.invitadoPor}` : ''}
              </span>
            </span>
            {cancelar && (
              <button type="button" onClick={() => cancelar(i)} aria-label={`Cancelar la invitación de ${i.username}`}
                className="h-9 px-3 flex items-center gap-1 bg-surface-container hover:bg-error-container/50 text-error font-label-sm text-label-sm uppercase tracking-wider">
                <Icono nombre="close" className="text-[18px]" /> Cancelar
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
