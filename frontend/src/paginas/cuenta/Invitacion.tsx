// La invitación al equipo de una tienda (/cuenta/invitacion/:id, el link del mail): se acepta o se rechaza.

import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAceptarInvitacion, useMisInvitaciones, useRechazarInvitacion } from '../../api/consultas'
import { ROLES } from '../../api/permisos'
import type { InvitacionEquipo, RolTienda } from '../../api/tipos'
import { useCambiarModo, useModos, useSesion } from '../../api/useSesion'
import { INICIO_PANEL } from '../../layout/panel'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Falla } from '../tienda/piezas'
import { PantallaCuenta } from './piezas'

const PUEDE: Record<RolTienda, string> = {
  DUENO: 'Todo, también manejar el equipo', ORGANIZADOR: 'Eventos, ligas y resultados', JUEZ: 'Tiempo, resultados y sanciones',
}

export function Invitacion() {
  useTitulo('Invitación')
  const id = useIdParam('invitacionId')
  const sesion = useSesion()
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: `/cuenta/invitacion/${id}` }} />
  return <Responder id={id} />
}

function Responder({ id }: { id: number | undefined }) {
  const mias = useMisInvitaciones()
  const aceptar = useAceptarInvitacion()
  const rechazar = useRechazarInvitacion()
  const [respondida, setRespondida] = useState<InvitacionEquipo | null>(null)
  if (respondida) return aceptar.isSuccess ? <Aceptada invitacion={respondida} /> : (
    <PantallaCuenta portada titulo="Rechazaste la invitación" bajada={`Le avisamos a ${respondida.tienda}. Si fue sin querer, pediles que te manden otra.`}>
      <Link to="/" className={BOTON_PRINCIPAL}>Ir a mi inicio</Link>
    </PantallaCuenta>
  )
  if (mias.isPending) return <Cargando />
  if (mias.isError) return <MensajeError error={mias.error} reintentar={() => void mias.refetch()} />
  const i = mias.data.find((x) => x.id === id)
  if (!i) {
    return (
      <PantallaCuenta portada titulo="La invitación no está" bajada="Puede que ya la hayas respondido, que la hayan cancelado o que sea para otra cuenta.">
        <Link to="/cuenta" className={BOTON_PRINCIPAL}>Ir a mi cuenta</Link>
      </PantallaCuenta>
    )
  }
  const ocupado = aceptar.isPending || rechazar.isPending
  return (
    <PantallaCuenta portada titulo={`${i.tienda} te invita a su equipo`} bajada="Tu cuenta de jugador sigue igual.">
      <dl>
        {[['Tu rol', ROLES[i.rol].nombre], ['Qué podés hacer', PUEDE[i.rol]], ['Dónde', i.rol === 'JUEZ' ? `En los eventos de ${i.tienda}` : `En ${i.tienda}`]].map(([que, valor]) => (
          <div key={que} className="flex justify-between gap-4 py-3 border-t border-surface-container-highest text-[15px]">
            <dt className="text-on-surface-variant">{que}</dt><dd className="min-w-0 font-semibold text-right break-words">{valor}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-2">
        <button type="button" disabled={ocupado} onClick={() => aceptar.mutate(i.id, { onSuccess: () => setRespondida(i) })} className={BOTON_PRINCIPAL}>Aceptar</button>
        <button type="button" disabled={ocupado} onClick={() => rechazar.mutate(i.id, { onSuccess: () => setRespondida(i) })} className={BOTON_SECUNDARIO}>No, gracias</button>
        <Falla error={aceptar.error ?? rechazar.error} />
      </div>
    </PantallaCuenta>
  )
}

function Aceptada({ invitacion: i }: { invitacion: InvitacionEquipo }) {
  const modo = useModos().find((m) => m.tienda?.id === i.tiendaId)
  const cambiar = useCambiarModo()
  const navegar = useNavigate()
  const cual = i.rol === 'JUEZ' ? 'juez' : 'tienda'
  return (
    <PantallaCuenta portada titulo="Ya sos parte del equipo" bajada={`Para volver más adelante, entrá a tu cuenta y cambiá a modo ${cual}.`}>
      {modo && <button type="button" onClick={() => { cambiar(modo); void navegar(INICIO_PANEL[modo.rol]) }} className={BOTON_PRINCIPAL}>Ir al modo {cual}</button>}
    </PantallaCuenta>
  )
}
