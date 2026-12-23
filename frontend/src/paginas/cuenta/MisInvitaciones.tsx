// Mi cuenta → las invitaciones a equipos de tiendas (B2). Al aceptar, la tienda aparece en el selector de modo.

import { useState } from 'react'
import { useAceptarInvitacion, useMisInvitaciones, useRechazarInvitacion } from '../../api/consultas'
import { ROLES } from '../../api/permisos'
import type { InvitacionEquipo } from '../../api/tipos'
import { BOTON_CHICO, BOTON_CHICO_DORADO } from '../../ui/clases'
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
          Ya estás en el equipo de {aceptada.tienda} como {ROLES[aceptada.rol].nombre.toLowerCase()}. Para entrar a su panel, elegí
          el modo en la pestaña Mi cuenta.
        </AvisoOk>
      )}
      {error && <ErrorFormulario error={error} />}
      {!!invitaciones.data?.length && (
        <h2 className="font-headline-sm text-2xl font-semibold">Te invitaron a un equipo</h2>
      )}
      <ul className="flex flex-col gap-space-sm">
        {invitaciones.data?.map((i) => (
          <li key={i.id} className="flex flex-col gap-2 bg-dorado-oscuro p-4">
            <span className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
              <Icono nombre={ROLES[i.rol].icono} className="text-[20px] text-secondary" />
              <span><strong>{i.tienda}</strong> como {ROLES[i.rol].nombre.toLowerCase()}
                {i.invitadoPor && <span className="text-outline"> · te invitó {i.invitadoPor}</span>}</span>
            </span>
            <span className="font-body-sm text-body-sm text-outline">{ROLES[i.rol].ayuda}</span>
            <span className="flex gap-space-sm">
              <button type="button" disabled={ocupado} aria-label={`Aceptar la invitación de ${i.tienda}`}
                onClick={() => { rechazar.reset(); aceptar.mutate(i.id, { onSuccess: () => setAceptada(i) }) }}
                className={BOTON_CHICO_DORADO}>
                Aceptar
              </button>
              <button type="button" disabled={ocupado} aria-label={`Rechazar la invitación de ${i.tienda}`}
                onClick={() => { aceptar.reset(); rechazar.mutate(i.id) }}
                className={BOTON_CHICO}>
                Rechazar
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  )
}
