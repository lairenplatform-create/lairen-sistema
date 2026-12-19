// Admin → Ligas (B17): las oficiales y las que dan pase al Nacional, para aprobarlas o rechazarlas con un motivo.
// Rechazada, vuelve a la tienda con el motivo; la corrige y la vuelve a mandar.

import { useState, type FormEvent } from 'react'
import { useCambioLigas, useCerrarTemporada, useConfirmarPases, useEventos, useLigasAprobadas, useLigasParaCerrar, useLigasPendientes, usePasesExtra,
  usePasesParaConfirmar, useRevisarLiga, useTemporadas } from '../../api/consultas'
import type { DestinoPase, Liga, PasesEvento } from '../../api/tipos'
import { TIPOS_EVENTO } from '../../torneo/evento'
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
      <PasesParaConfirmar />
      <CerrarTemporada />
      <PasesExtra />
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

/** B23: la temporada abierta suma los pases; al cerrarla se abre la siguiente. */
function CerrarTemporada() {
  const abierta = useTemporadas().data?.find((t) => t.abierta)
  const cerrar = useCerrarTemporada()
  const [preguntando, setPreguntando] = useState(false)
  if (!abierta) return null
  return (
    <Tarjeta titulo={`Temporada ${abierta.anio}`} icono="event_repeat"
      subtitulo={`Los pases que se dan ahora son para el Nacional ${abierta.anio}.`}>
      {cerrar.error && <ErrorFormulario error={cerrar.error} />}
      <div>
        <button type="button" className={botonChico} onClick={() => setPreguntando(true)}>Cerrar la temporada {abierta.anio}</button>
      </div>
      {preguntando && (
        <Confirmar titulo={`¿Cerrar la temporada ${abierta.anio}?`} textoConfirmar="Cerrar temporada" ocupado={cerrar.isPending}
          confirmar={() => cerrar.mutate(undefined, { onSettled: () => setPreguntando(false) })} cancelar={() => setPreguntando(false)}>
          <p>Se abre la {abierta.anio + 1}: lo que se juegue desde ahora da pases para el Nacional {abierta.anio + 1}. No se puede deshacer.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}

const DESTINO: Record<DestinoPase, string> = { NACIONAL: 'al Nacional', CONCLAVE: 'al Cónclave', CLASIFICATORIO: 'gratis a un Clasificatorio de' }

/** B21: regionales (pases según los que jugaron) y Winter/Summer Cup (4) terminados: el admin confirma la propuesta.
 * B23: el Nacional propone campeón y subcampeón, con pase al de la temporada siguiente.
 * B24: el Clasificatorio da uno al Cónclave y la Copa, una inscripción gratis a un Clasificatorio. */
function PasesParaConfirmar() {
  const eventos = usePasesParaConfirmar().data ?? []
  const confirmar = useConfirmarPases()
  const [aConfirmar, setAConfirmar] = useState<PasesEvento | null>(null)
  if (eventos.length === 0) return null
  return (
    <Tarjeta titulo="Pases para confirmar" icono="verified"
      subtitulo="En el orden final; si alguno ya tiene pase o fue descalificado, baja al siguiente.">
      {confirmar.error && <ErrorFormulario error={confirmar.error} />}
      <ul aria-label="Pases para confirmar" className="flex flex-col divide-y divide-surface-container font-body-md text-body-md">
        {eventos.map((e) => (
          <li key={e.eventoId} className="flex items-start justify-between gap-space-sm py-1.5">
            <span className="text-on-surface">
              {e.evento} · {e.tienda}
              <span className="text-outline"> · {TIPOS_EVENTO[e.tipo]} · jugaron {e.jugaron} · {e.cupos} {e.cupos === 1 ? 'pase' : 'pases'} {DESTINO[e.destino]} {e.temporada}</span>
              <span className="block text-on-surface-variant">
                {e.propuestos.length ? e.propuestos.map((p) => `${p.posicion}° ${p.nombre}`).join(', ') : 'Todos ya tienen pase: no se da ninguno.'}
              </span>
            </span>
            <button type="button" className={botonChico} aria-label={`Confirmar pases de ${e.evento}`} onClick={() => setAConfirmar(e)}>Confirmar</button>
          </li>
        ))}
      </ul>
      {aConfirmar && (
        <Confirmar titulo={`¿Confirmar los pases de ${aConfirmar.evento}?`} textoConfirmar="Confirmar pases" ocupado={confirmar.isPending}
          confirmar={() => confirmar.mutate(aConfirmar.eventoId, { onSettled: () => setAConfirmar(null) })} cancelar={() => setAConfirmar(null)}>
          <p>Pase {DESTINO[aConfirmar.destino]} {aConfirmar.temporada}: {aConfirmar.propuestos.map((p) => p.nombre).join(', ') || 'nadie'}. No se puede deshacer.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}

/** B22: pases de más a un evento terminado o a una liga cerrada; van en cascada a los siguientes sin pase. */
function PasesExtra() {
  const ligas = (useLigasAprobadas().data ?? []).filter((l) => l.cerrada)
  const eventos = useEventos({ estado: 'TERMINADA' }).data ?? []
  const sumar = usePasesExtra()
  const [origen, setOrigen] = useState('')
  const [cantidad, setCantidad] = useState(1)
  const [motivo, setMotivo] = useState('')
  const [destino, setDestino] = useState<DestinoPase>('NACIONAL')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    const [tipo, id] = origen.split('-')
    sumar.mutate({ eventoId: tipo === 'evento' ? Number(id) : null, ligaId: tipo === 'liga' ? Number(id) : null, cantidad, motivo: motivo.trim(), destino },
      { onSuccess: () => { setOrigen(''); setMotivo('') } })
  }
  return (
    <Tarjeta titulo="Pases extra" icono="add_circle" subtitulo="Van a los siguientes sin pase del orden final.">
      {sumar.error && <ErrorFormulario error={sumar.error} />}
      {sumar.data && <p role="status" className="font-body-md text-body-md text-on-surface">Pase para {sumar.data.map((c) => c.jugador).join(', ')}.</p>}
      <form onSubmit={enviar} aria-label="Pases extra" className="grid grid-cols-1 md:grid-cols-[1fr_8rem_6rem_1fr_auto] gap-space-sm items-end">
        <label className="flex flex-col gap-1 font-label-sm text-label-sm text-outline">
          Evento o liga
          <select value={origen} onChange={(e) => setOrigen(e.target.value)} required className={claseCampo()}>
            <option value="">Elegí</option>
            <optgroup label="Ligas cerradas">{ligas.map((l) => <option key={l.id} value={`liga-${l.id}`}>{l.nombre} · {l.tienda}</option>)}</optgroup>
            <optgroup label="Eventos terminados">{eventos.map((e) => <option key={e.id} value={`evento-${e.id}`}>{e.nombre} · {e.tienda}</option>)}</optgroup>
          </select>
        </label>
        <label className="flex flex-col gap-1 font-label-sm text-label-sm text-outline">
          Pase a
          <select value={destino} onChange={(e) => setDestino(e.target.value as DestinoPase)} className={claseCampo()}>
            <option value="NACIONAL">Nacional</option>
            <option value="CONCLAVE">Cónclave</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 font-label-sm text-label-sm text-outline">
          Cuántos
          <input type="number" min={1} max={16} value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} required className={claseCampo()} />
        </label>
        <label className="flex flex-col gap-1 font-label-sm text-label-sm text-outline">
          Motivo (opcional)
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={150} className={claseCampo()} />
        </label>
        <button type="submit" className={botonChico} disabled={!origen || sumar.isPending}>Sumar pases</button>
      </form>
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
