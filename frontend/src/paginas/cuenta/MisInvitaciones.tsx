// Mi cuenta → las invitaciones a equipos de tiendas (B2). Al aceptar, la tienda aparece en el selector de modo.

import { useState } from 'react'
import { useAceptarInvitacion, useMisInvitaciones, useRechazarInvitacion } from '../../api/consultas'
import { ROLES } from '../../api/permisos'
import type { InvitacionEquipo } from '../../api/tipos'
import { Icono } from '../../ui/Icono'
import { AvisoOk, ErrorFormulario } from './piezas'

export function MisInvitaciones() {
  const invitaciones = useMisInvitaciones()
  const aceptar = useAceptarInvitacion()
  const rechazar = useRechazarInvitacion()
  const [aceptada, setAceptada] = useState<InvitacionEquipo | null>(null)
  const error = aceptar.error ?? rechazar.error
  const ocupado = aceptar.isPending || rechazar.isPending

  if (!invitaciones.data?.length && !aceptada) return null
  return (
    <section aria-label="Invitaciones" className="flex flex-col gap-space-xs">
      {aceptada && (
        <AvisoOk>
          Ya estás en el equipo de {aceptada.tienda} como {ROLES[aceptada.rol].nombre.toLowerCase()}. Elegí el modo arriba
          para entrar a su panel.
        </AvisoOk>
      )}
      {error && <ErrorFormulario error={error} />}
      {!!invitaciones.data?.length && (
        <h2 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Te invitaron a un equipo</h2>
      )}
      <ul className="flex flex-col gap-space-sm">
        {invitaciones.data?.map((i) => (
          <li key={i.id} className="flex flex-col gap-space-xs bg-surface-container p-space-sm">
            <span className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
              <Icono nombre={ROLES[i.rol].icono} className="text-[20px] text-secondary" />
              <span><strong>{i.tienda}</strong> como {ROLES[i.rol].nombre.toLowerCase()}
                {i.invitadoPor && <span className="text-outline"> · te invitó {i.invitadoPor}</span>}</span>
            </span>
            <span className="font-body-sm text-body-sm text-outline">{ROLES[i.rol].ayuda}</span>
            <span className="flex gap-space-sm">
              <button type="button" disabled={ocupado} aria-label={`Aceptar la invitación de ${i.tienda}`}
                onClick={() => { rechazar.reset(); aceptar.mutate(i.id, { onSuccess: () => setAceptada(i) }) }}
                className="h-9 px-3 flex items-center gap-1 bg-primary-container text-on-primary font-label-sm text-label-sm uppercase tracking-wider disabled:opacity-60">
                <Icono nombre="check" className="text-[18px]" /> Aceptar
              </button>
              <button type="button" disabled={ocupado} aria-label={`Rechazar la invitación de ${i.tienda}`}
                onClick={() => { aceptar.reset(); rechazar.mutate(i.id) }}
                className="h-9 px-3 flex items-center gap-1 bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider disabled:opacity-60">
                <Icono nombre="close" className="text-[18px]" /> Rechazar
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
