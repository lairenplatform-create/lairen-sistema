// Admin → Ligas (B17): las oficiales y las que dan pase al Nacional, para aprobarlas o rechazarlas con un motivo.
// Rechazada, vuelve a la tienda con el motivo; la corrige y la vuelve a mandar.

import { useState, type FormEvent } from 'react'
import { useCambioLigas, useLigasParaCerrar, useLigasPendientes, useRevisarLiga } from '../../api/consultas'
import type { Liga } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { textoReglas, tipoLiga } from '../../torneo/liga'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { ErrorFormulario } from '../cuenta/piezas'
import { botonChico, claseCampo } from './estilos'
import { CabeceraAdmin, Confirmar, Tarjeta } from './piezas'

export function AdminLigas() {
  useTitulo('Ligas para aprobar')
  const pendientes = useLigasPendientes()
  return (
    <div className="flex flex-col gap-space-lg max-w-4xl">
      <CabeceraAdmin titulo="Ligas para aprobar"
        descripcion="Las oficiales y las que dan pase al Nacional no se ven en público hasta que las aprobás." />
      {pendientes.isPending ? <Cargando /> : pendientes.isError
        ? <MensajeError error={pendientes.error} reintentar={() => void pendientes.refetch()} />
        : pendientes.data.length === 0 ? <Vacio titulo="No hay ligas esperando" />
        : pendientes.data.map((l) => <Pendiente key={l.id} liga={l} />)}
      <ParaCerrar />
    </div>
  )
}

/** B18: las oficiales o con pase aprobadas y abiertas. Las cierra el admin, aunque quede alguna fecha. */
function ParaCerrar() {
  const abiertas = useLigasParaCerrar().data ?? []
  const cambiar = useCambioLigas()
  const [aCerrar, setACerrar] = useState<Liga | null>(null)
  if (abiertas.length === 0) return null
  return (
    <Tarjeta titulo="Para cerrar" icono="flag" subtitulo="Al cerrarla se guarda la tabla final y quedan marcados los que clasifican.">
      {cambiar.error && <ErrorFormulario error={cambiar.error} />}
      <ul aria-label="Ligas para cerrar" className="flex flex-col divide-y divide-surface-container font-body-md text-body-md">
        {abiertas.map((l) => (
          <li key={l.id} className="flex items-center justify-between gap-space-sm py-1.5">
            <span className="text-on-surface">{l.nombre} · {l.tienda}<span className="text-outline"> · {tipoLiga(l)} · {l.fechas.length} fechas</span></span>
            <button type="button" className={botonChico} aria-label={`Cerrar ${l.nombre}`} onClick={() => setACerrar(l)}>Cerrar</button>
          </li>
        ))}
      </ul>
      {aCerrar && (
        <Confirmar titulo={`¿Cerrar ${aCerrar.nombre}?`} textoConfirmar="Cerrar liga" ocupado={cambiar.isPending}
          confirmar={() => cambiar.mutate({ cerrar: aCerrar.id }, { onSettled: () => setACerrar(null) })} cancelar={() => setACerrar(null)}>
          <p>Se guarda la tabla final{aCerrar.paseNacional && ` y clasifican los primeros ${aCerrar.clasifican}`}. No se puede reabrir.</p>
          {aCerrar.fechas.some((f) => f.estado === 'PROXIMA' || f.estado === 'EN_CURSO') && <p>Quedan fechas sin jugar: no van a contar.</p>}
        </Confirmar>
      )}
    </Tarjeta>
  )
}

function Pendiente({ liga }: { liga: Liga }) {
  const revisar = useRevisarLiga()
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const rechazar = (e: FormEvent) => {
    e.preventDefault()
    if (motivo.trim()) revisar.mutate({ id: liga.id, motivo: motivo.trim() })
  }
  return (
    <Tarjeta titulo={`${liga.nombre} · ${liga.tienda}`} icono="emoji_events" subtitulo={tipoLiga(liga)}
      acciones={<span className="flex gap-space-sm">
        <button type="button" className={botonChico} disabled={revisar.isPending} aria-label={`Aprobar ${liga.nombre}`}
          onClick={() => revisar.mutate({ id: liga.id })}>Aprobar</button>
        <button type="button" className={botonChico} disabled={revisar.isPending} aria-label={`Rechazar ${liga.nombre}`}
          onClick={() => setRechazando(true)}>Rechazar</button>
      </span>}>
      {revisar.error && <ErrorFormulario error={revisar.error} />}
      <ul aria-label={`Reglas de ${liga.nombre}`} className="flex flex-col gap-1 font-body-md text-body-md text-on-surface-variant">
        {textoReglas(liga.reglas).map((r) => <li key={r}>{r}</li>)}
      </ul>
      {rechazando && (
        <form onSubmit={rechazar} aria-label={`Rechazar ${liga.nombre}`} className="flex gap-space-sm items-end">
          <label className="flex flex-col gap-1 grow font-label-sm text-label-sm text-outline">
            Motivo (lo ve la tienda)
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} required maxLength={200} className={claseCampo()} />
          </label>
          <button type="submit" className={botonChico} disabled={revisar.isPending}>Mandar rechazo</button>
        </form>
      )}
    </Tarjeta>
  )
}
