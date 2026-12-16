// Mi cuenta → los eventos a los que el admin me asignó como juez (B15). Acepto o rechazo; aceptado, lo llevo desde el panel.

import { Link } from 'react-router'
import { useMisArbitrajes, useResponderArbitraje } from '../../api/consultas'
import type { JuezEvento } from '../../api/tipos'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { ErrorFormulario } from './piezas'

const nombre = (j: JuezEvento) => j.evento ?? `el evento de ${j.tienda}`

export function MisArbitrajes() {
  const asignaciones = useMisArbitrajes()
  const responder = useResponderArbitraje()

  if (!asignaciones.data?.length) return null
  return (
    <section aria-label="Eventos para arbitrar" className="flex flex-col gap-space-xs">
      {responder.error && <ErrorFormulario error={responder.error} />}
      <h2 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Te asignaron como juez</h2>
      <ul className="flex flex-col gap-space-sm">
        {asignaciones.data.map((j) => {
          const cuando = momentoArgentina(j.inicio)
          return (
            <li key={j.id} className="flex flex-col gap-space-xs bg-surface-container p-space-sm">
              <span className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
                <Icono nombre="gavel" className="text-[20px] text-secondary" />
                <span><strong>{nombre(j)}</strong> en {j.tienda}
                  <span className="text-outline"> · {cuando.dia} {cuando.evento} {cuando.hora}</span></span>
              </span>
              {j.aceptado ? (
                <Link to={`/admin/tienda/eventos/${j.eventoId}`} aria-label={`Llevar ${nombre(j)}`}
                  className="self-start h-9 px-3 flex items-center gap-1 bg-primary-container text-on-primary font-label-sm text-label-sm uppercase tracking-wider">
                  <Icono nombre="groups" className="text-[18px]" /> Llevar el evento
                </Link>
              ) : (
                <span className="flex gap-space-sm">
                  <button type="button" disabled={responder.isPending} aria-label={`Aceptar arbitrar ${nombre(j)}`}
                    onClick={() => responder.mutate({ id: j.id, acepta: true })}
                    className="h-9 px-3 flex items-center gap-1 bg-primary-container text-on-primary font-label-sm text-label-sm uppercase tracking-wider disabled:opacity-60">
                    <Icono nombre="check" className="text-[18px]" /> Aceptar
                  </button>
                  <button type="button" disabled={responder.isPending} aria-label={`Rechazar arbitrar ${nombre(j)}`}
                    onClick={() => responder.mutate({ id: j.id, acepta: false })}
                    className="h-9 px-3 flex items-center gap-1 bg-surface-container-high text-on-surface-variant font-label-sm text-label-sm uppercase tracking-wider disabled:opacity-60">
                    <Icono nombre="close" className="text-[18px]" /> Rechazar
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
