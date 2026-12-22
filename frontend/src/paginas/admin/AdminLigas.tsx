// Admin → Pendientes: las tiendas y las ligas que esperan una respuesta, y los pases. Ligas (B17): las oficiales y las que dan pase al Nacional, para aprobarlas o rechazarlas con un motivo.
// Rechazada, vuelve a la tienda con el motivo; la corrige y la vuelve a mandar.

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useCambioLigas, useCerrarTemporada, useConfirmarPases, useEventos, useLigasAprobadas, useLigasParaCerrar, useLigasPendientes, usePasesExtra,
  usePasesParaConfirmar, usePedidosTienda, useRevisarLiga, useTemporadas } from '../../api/consultas'
import type { DestinoPase, Liga, PasesEvento } from '../../api/tipos'
import { TIPOS_EVENTO } from '../../torneo/evento'
import { useTitulo } from '../../layout/useTitulo'
import { textoReglas, tipoLiga } from '../../torneo/liga'
import { BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../../ui/clases'
import { Icono } from '../../ui/Icono'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { ErrorFormulario } from '../cuenta/piezas'
import { botonChico, claseCampo } from './estilos'
import { CabeceraAdmin, Confirmar, Tarjeta } from './piezas'

export function AdminLigas() {
  useTitulo('Admin · Pendientes')
  const pendientes = useLigasPendientes()
  return (
    <div className="flex flex-col gap-space-lg">
      <CabeceraAdmin titulo="Pendientes" />
      <TiendasPendientes />
      <section aria-label="Ligas" className="flex flex-col gap-space-sm">
        <div>
          <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">Ligas</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">Las oficiales y las que dan pase al Nacional no se ven en público hasta que las aprobás.</p>
        </div>
        {pendientes.isPending ? <Cargando /> : pendientes.isError
          ? <MensajeError error={pendientes.error} reintentar={() => void pendientes.refetch()} />
          : pendientes.data.length === 0 ? <Vacio titulo="No hay ligas esperando" />
          : pendientes.data.map((l) => <Pendiente key={l.id} liga={l} />)}
      </section>
      <ParaCerrar />
      <PasesParaConfirmar />
      <CerrarTemporada />
      <PasesExtra />
    </div>
  )
}

/** Las tiendas nuevas que esperan respuesta; se aprueban o rechazan en Tiendas. */
function TiendasPendientes() {
  const pedidos = usePedidosTienda().data?.filter((p) => p.estado === 'PENDIENTE') ?? []
  if (pedidos.length === 0) return null
  return (
    <section aria-label="Tiendas para aprobar" className="flex flex-col gap-space-sm">
      <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">Tiendas</h2>
      <ul className="flex flex-col gap-1">
        {pedidos.map((p) => (
          <li key={p.id}>
            <Link to="/admin/tiendas" className={`flex items-center gap-4 p-4 md:px-5 transition-colors ${filaClara(false)}`}>
              <span className="flex-1 min-w-0">
                <span className="block font-headline-sm text-headline-sm text-on-surface">{p.nombre}</span>
                <span className="block font-body-sm text-body-sm text-on-surface-variant">{[p.direccion, p.ciudad, p.provincia].filter(Boolean).join(', ')}</span>
              </span>
              <Icono nombre="chevron_right" className="text-outline" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** B18: las oficiales o con pase aprobadas y abiertas. Las cierra el admin, aunque quede alguna fecha. */
function ParaCerrar() {
  const abiertas = useLigasParaCerrar().data ?? []
  const cambiar = useCambioLigas()
  const [aCerrar, setACerrar] = useState<Liga | null>(null)
  if (abiertas.length === 0) return null
  return (
    <Tarjeta titulo="Para cerrar" subtitulo="Al cerrarla se guarda la tabla final y quedan marcados los que clasifican.">
      {cambiar.error && <ErrorFormulario error={cambiar.error} />}
      <ul aria-label="Ligas para cerrar" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest text-[15px]">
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
    <Tarjeta titulo="Pases para confirmar"
      subtitulo="En el orden final; si alguno ya tiene pase o fue descalificado, baja al siguiente.">
      {confirmar.error && <ErrorFormulario error={confirmar.error} />}
      <ul aria-label="Pases para confirmar" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest text-[15px]">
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

function Pendiente({ liga }: { liga: Liga }) {
  const revisar = useRevisarLiga()
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const rechazar = (e: FormEvent) => {
    e.preventDefault()
    if (motivo.trim()) revisar.mutate({ id: liga.id, motivo: motivo.trim() })
  }
  return (
    <Tarjeta titulo={`${liga.nombre} · ${liga.tienda}`} subtitulo={tipoLiga(liga)}>
      {revisar.error && <ErrorFormulario error={revisar.error} />}
      <ul aria-label={`Reglas de ${liga.nombre}`} className="flex flex-col gap-1 text-[15px] text-on-surface-variant">
        {textoReglas(liga.reglas).map((r) => <li key={r}>{r}</li>)}
      </ul>
      {!rechazando && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BOTON_PRINCIPAL} disabled={revisar.isPending} aria-label={`Aprobar ${liga.nombre}`}
            onClick={() => revisar.mutate({ id: liga.id })}>Aprobar liga</button>
          <button type="button" className={BOTON_PELIGRO} disabled={revisar.isPending} aria-label={`Rechazar ${liga.nombre}`}
            onClick={() => setRechazando(true)}>Rechazar</button>
        </div>
      )}
      {rechazando && (
        <form onSubmit={rechazar} aria-label={`Rechazar ${liga.nombre}`} className="flex flex-col gap-space-sm">
          <label className="flex flex-col gap-1.5 grow text-sm font-semibold text-on-surface">
            Motivo (lo ve la tienda)
            <input value={motivo} onChange={(e) => setMotivo(e.target.value)} required maxLength={200} className={claseCampo()} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={BOTON_PELIGRO} disabled={revisar.isPending}>Mandar rechazo</button>
            <button type="button" className={BOTON_SECUNDARIO} onClick={() => setRechazando(false)}>Volver</button>
          </div>
        </form>
      )}
    </Tarjeta>
  )
}
