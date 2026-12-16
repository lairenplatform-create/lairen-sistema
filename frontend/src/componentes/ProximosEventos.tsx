// Torneos y especiales próximos de una tienda (B6), para su página. Las fechas de liga van en su tabla.

import { Link } from 'react-router'
import { useEventos } from '../api/consultas'
import { TIPOS_EVENTO } from '../torneo/evento'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { momentoArgentina } from '../ui/formato'

export function ProximosEventos({ tiendaId, vacio = true }: { tiendaId: number; vacio?: boolean }) {
  const eventos = useEventos({ tienda: tiendaId, estado: 'PROXIMA' })
  const otros = (eventos.data ?? []).filter((f) => f.semana === null).reverse() // el más próximo primero
  if (!vacio && !otros.length) return null

  return (
    <section aria-label="Próximos eventos">
      <h2 className="font-title-md text-title-md text-on-surface mb-space-sm">Próximos eventos</h2>
      {eventos.isPending ? <Cargando /> : eventos.isError ? (
        <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
      ) : !otros.length ? (
        <Vacio titulo="No tiene eventos cargados por ahora." />
      ) : (
        <ul className="flex flex-col gap-space-xs">
          {otros.map((f) => {
            const m = f.inicio ? momentoArgentina(f.inicio) : null
            return (
              <li key={f.id}>
                <Link to={`/eventos/${f.id}`} className="flex flex-wrap items-baseline justify-between gap-2 p-space-sm bg-surface-container-low hover:bg-surface-container">
                  <span className="font-title-md text-title-md text-on-surface">
                    <span className="text-secondary">{TIPOS_EVENTO[f.tipo]}</span> · {f.nombre}
                  </span>
                  {m && <span className="font-body-md text-body-md text-on-surface-variant">{m.dia} {m.evento} · {m.hora} hs</span>}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
