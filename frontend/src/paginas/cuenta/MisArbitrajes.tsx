// Mi cuenta → los eventos a los que el admin me asignó como juez (B15). Acepto o rechazo; aceptado, lo llevo desde el panel.

import { Link } from 'react-router'
import { useMisArbitrajes, useResponderArbitraje } from '../../api/consultas'
import type { JuezEvento } from '../../api/tipos'
import { useCambiarModo, useModos } from '../../api/useSesion'
import { momentoArgentina } from '../../ui/formato'
import { BOTON_CHICO, BOTON_CHICO_DORADO } from '../../ui/clases'
import { Icono } from '../../ui/Icono'
import { ErrorFormulario } from './piezas'

const nombre = (j: JuezEvento) => j.evento ?? `el evento de ${j.tienda}`

export function MisArbitrajes() {
  const asignaciones = useMisArbitrajes()
  const responder = useResponderArbitraje()
  const juez = useModos().find((m) => m.rol === 'JUEZ')
  const cambiar = useCambiarModo()

  if (!asignaciones.data?.length) return null
  return (
    <section aria-label="Eventos para arbitrar" className="flex flex-col gap-space-xs">
      {responder.error && <ErrorFormulario error={responder.error} />}
      <h2 className="font-headline-sm text-2xl font-semibold">Te asignaron como juez</h2>
      <ul className="flex flex-col gap-space-sm">
        {asignaciones.data.map((j) => {
          const cuando = momentoArgentina(j.inicio)
          return (
            <li key={j.id} className="flex flex-col gap-2 bg-dorado-oscuro p-4">
              <span className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
                <Icono nombre="gavel" className="text-[20px] text-secondary" />
                <span><strong>{j.evento ?? `Evento de ${j.tienda}`}</strong>{j.evento && ` en ${j.tienda}`}
                  <span className="text-outline"> · {cuando.dia} {cuando.evento} {cuando.hora}</span></span>
              </span>
              {j.aceptado ? (
                <Link to={`/admin/tienda/eventos/${j.eventoId}`} aria-label={`Llevar ${nombre(j)}`} onClick={() => juez && cambiar(juez)}
                  className={`${BOTON_CHICO_DORADO} self-start`}>
                  Llevar el evento
                </Link>
              ) : (
                <span className="flex gap-space-sm">
                  <button type="button" disabled={responder.isPending} aria-label={`Aceptar arbitrar ${nombre(j)}`}
                    onClick={() => responder.mutate({ id: j.id, acepta: true })}
                    className={BOTON_CHICO_DORADO}>
                    Aceptar
                  </button>
                  <button type="button" disabled={responder.isPending} aria-label={`Rechazar arbitrar ${nombre(j)}`}
                    onClick={() => responder.mutate({ id: j.id, acepta: false })}
                    className={BOTON_CHICO}>
                    Rechazar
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
