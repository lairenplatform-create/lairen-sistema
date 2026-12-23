// Admin → Clasificados: cerrar la temporada y dar pases de más.

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useCerrarTemporada, useEventos, useLigasAprobadas, usePasesExtra, useTemporadas } from '../../api/consultas'
import type { DestinoPase } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { BOTON_SECUNDARIO, ENLACE } from '../../ui/clases'
import { ErrorFormulario } from '../cuenta/piezas'
import { botonChico, claseCampo } from './estilos'
import { CabeceraAdmin, Confirmar, Tarjeta } from './piezas'

export function AdminClasificados() {
  useTitulo('Clasificados')
  return (
    <div className="flex flex-col gap-space-lg">
      <CabeceraAdmin titulo="Clasificados" />
      <Link to="/clasificados" className={ENLACE}>Ver la lista y bajarla en Excel</Link>
      <CerrarTemporada />
      <PasesExtra />
    </div>
  )
}

/** B23: la temporada abierta suma los pases; al cerrarla se abre la siguiente. */
function CerrarTemporada() {
  const abierta = useTemporadas().data?.find((t) => t.abierta)
  const cerrar = useCerrarTemporada()
  const [preguntando, setPreguntando] = useState(false)
  if (!abierta) return null
  return (
    <Tarjeta titulo={`Temporada ${abierta.anio}`}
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
    <Tarjeta titulo="Pases extra" subtitulo="Van a los siguientes sin pase del orden final.">
      {sumar.error && <ErrorFormulario error={sumar.error} />}
      {sumar.data && <p role="status" className="font-body-md text-body-md text-on-surface">Pase para {sumar.data.map((c) => c.jugador).join(', ')}.</p>}
      <form onSubmit={enviar} aria-label="Pases extra" className="grid grid-cols-1 md:grid-cols-[1fr_9rem_6rem_1fr_auto] gap-space-sm items-end">
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-on-surface">
          Evento o liga
          <select value={origen} onChange={(e) => setOrigen(e.target.value)} required className={claseCampo()}>
            <option value="">Elegí</option>
            <optgroup label="Ligas cerradas">{ligas.map((l) => <option key={l.id} value={`liga-${l.id}`}>{l.nombre} · {l.tienda}</option>)}</optgroup>
            <optgroup label="Eventos terminados">{eventos.map((e) => <option key={e.id} value={`evento-${e.id}`}>{e.nombre} · {e.tienda}</option>)}</optgroup>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-on-surface">
          Pase a
          <select value={destino} onChange={(e) => setDestino(e.target.value as DestinoPase)} className={claseCampo()}>
            <option value="NACIONAL">Nacional</option>
            <option value="CONCLAVE">Cónclave</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-on-surface">
          Cuántos
          <input type="number" min={1} max={16} value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))} required className={claseCampo()} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold text-on-surface">
          Motivo (opcional)
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={150} className={claseCampo()} />
        </label>
        <button type="submit" className={BOTON_SECUNDARIO} disabled={!origen || sumar.isPending}>Sumar pases</button>
      </form>
    </Tarjeta>
  )
}
