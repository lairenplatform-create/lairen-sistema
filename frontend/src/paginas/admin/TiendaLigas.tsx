// B16: las ligas de la tienda. El dueño y los organizadores las crean con sus reglas, suman torneos como fechas
// y cargan ajustes con motivo. Las reglas no se cambian una vez arrancada (lo controla el back).

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAjusteLiga, useCambioLigas, useEventosDeMiTienda, useMisLigas, useTablaLiga } from '../../api/consultas'
import type { DatosLiga, Liga, ReglasLiga } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { REGLAS_POR_DEFECTO, textoReglas } from '../../torneo/liga'
import { Cargando, MensajeError } from '../../ui/Estados'
import { ErrorFormulario } from '../cuenta/piezas'
import { botonChico, claseCampo } from './estilos'
import { BotonPrincipal, CabeceraAdmin, Campo, Tarjeta } from './piezas'

const CAMPOS: { clave: keyof ReglasLiga; etiqueta: string; max: number }[] = [
  { clave: 'victoria', etiqueta: 'Ganar', max: 100 },
  { clave: 'empate', etiqueta: 'Empatar', max: 100 },
  { clave: 'derrota', etiqueta: 'Perder', max: 100 },
  { clave: 'asistencia', etiqueta: 'Por jugar la fecha', max: 100 },
  { clave: 'extraGanador', etiqueta: 'Extra al primero', max: 100 },
  { clave: 'descartes', etiqueta: 'Peores fechas que no cuentan', max: 50 },
]

export function TiendaLigas() {
  useTitulo('Ligas')
  const ligas = useMisLigas()
  return (
    <div className="flex flex-col gap-space-lg max-w-4xl">
      <CabeceraAdmin titulo="Ligas"
        descripcion="Cada fecha es un torneo de tu tienda. Las reglas se eligen al crearla y no se cambian cuando arranca la primera fecha." />
      <NuevaLiga />
      {ligas.isPending ? <Cargando /> : ligas.isError ? <MensajeError error={ligas.error} reintentar={() => void ligas.refetch()} />
        : ligas.data.map((l) => <PanelLiga key={l.id} liga={l} todas={ligas.data} />)}
    </div>
  )
}

function NuevaLiga() {
  const crear = useCambioLigas()
  const [datos, setDatos] = useState<DatosLiga>({ nombre: '', ...REGLAS_POR_DEFECTO })
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate({ crear: { ...datos, nombre: datos.nombre.trim() } }, { onSuccess: () => setDatos({ nombre: '', ...REGLAS_POR_DEFECTO }) })
  }
  return (
    <Tarjeta titulo="Nueva liga" icono="emoji_events" subtitulo="Lo que dejes en 0 no se usa.">
      <form onSubmit={enviar} aria-label="Nueva liga" className="flex flex-col gap-space-md">
        {crear.error && <ErrorFormulario error={crear.error} />}
        <Campo etiqueta="Nombre">
          <input value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })} required maxLength={80} className={claseCampo()} />
        </Campo>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-space-sm">
          {CAMPOS.map((c) => (
            <Campo key={c.clave} etiqueta={c.etiqueta}>
              <input type="number" min={0} max={c.max} value={datos[c.clave]} required className={claseCampo()}
                onChange={(e) => setDatos({ ...datos, [c.clave]: Number(e.target.value) })} />
            </Campo>
          ))}
        </div>
        <BotonPrincipal type="submit" icono="add" ocupado={crear.isPending}>Crear liga</BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

function PanelLiga({ liga, todas }: { liga: Liga; todas: Liga[] }) {
  const cambiar = useCambioLigas()
  const eventos = useEventosDeMiTienda().data ?? []
  const enAlguna = new Set(todas.flatMap((l) => l.fechas.map((f) => f.id)))
  const libres = eventos.filter((e) => (e.tipo === 'TORNEO' || e.tipo === 'FECHA_LIGA') && !enAlguna.has(e.id) && e.estado !== 'NO_JUGADA')
  const [eventoId, setEventoId] = useState('')

  return (
    <Tarjeta titulo={liga.nombre} icono="emoji_events" subtitulo={textoReglas(liga.reglas).join(' · ')}
      acciones={<span className="flex gap-space-sm">
        <Link to={`/ligas/${liga.id}`} className={botonChico}>Ver tabla</Link>
        {!liga.arrancada && <button type="button" className={botonChico} disabled={cambiar.isPending}
          aria-label={`Borrar ${liga.nombre}`} onClick={() => cambiar.mutate({ borrar: liga.id })}>Borrar</button>}
      </span>}>
      {cambiar.error && <ErrorFormulario error={cambiar.error} />}
      <ul aria-label={`Fechas de ${liga.nombre}`} className="flex flex-col divide-y divide-surface-container font-body-md text-body-md">
        {liga.fechas.map((f, i) => (
          <li key={f.id} className="flex items-center justify-between gap-space-sm py-1.5">
            <span className="text-on-surface">Fecha {i + 1} · {f.nombre}</span>
            {(f.estado === 'PROXIMA' || f.estado === 'NO_JUGADA') && (
              <button type="button" className={botonChico} disabled={cambiar.isPending} aria-label={`Sacar ${f.nombre}`}
                onClick={() => cambiar.mutate({ liga: liga.id, sacar: f.id })}>Sacar</button>
            )}
          </li>
        ))}
      </ul>
      {libres.length > 0 && (
        <div className="flex gap-space-sm items-end">
          <Campo etiqueta="Sumar un torneo como fecha">
            <select value={eventoId} onChange={(e) => setEventoId(e.target.value)} className={claseCampo()}>
              <option value="">Elegí un torneo</option>
              {libres.map((e) => <option key={e.id} value={e.id}>{e.nombre ?? `Semana ${e.semana}`}</option>)}
            </select>
          </Campo>
          <button type="button" className={botonChico} disabled={!eventoId || cambiar.isPending}
            onClick={() => cambiar.mutate({ liga: liga.id, sumar: Number(eventoId) }, { onSuccess: () => setEventoId('') })}>Sumar fecha</button>
        </div>
      )}
      <Ajustes ligaId={liga.id} />
    </Tarjeta>
  )
}

function Ajustes({ ligaId }: { ligaId: number }) {
  const tabla = useTablaLiga(ligaId).data
  const ajustar = useAjusteLiga(ligaId)
  const [jugadorId, setJugadorId] = useState('')
  const [puntos, setPuntos] = useState(0)
  const [motivo, setMotivo] = useState('')
  if (!tabla?.filas.length) return null

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    ajustar.mutate({ jugadorId: Number(jugadorId), puntos, motivo: motivo.trim() }, { onSuccess: () => { setPuntos(0); setMotivo('') } })
  }
  return (
    <div className="flex flex-col gap-space-sm">
      <h3 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Ajustes</h3>
      {ajustar.error && <ErrorFormulario error={ajustar.error} />}
      {tabla.ajustes.length > 0 && (
        <ul aria-label="Ajustes" className="flex flex-col divide-y divide-surface-container font-body-md text-body-md">
          {tabla.ajustes.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-space-sm py-1.5">
              <span className="text-on-surface">{a.puntos > 0 ? '+' : ''}{a.puntos} {a.jugador}<span className="text-outline"> · {a.motivo}</span></span>
              <button type="button" className={botonChico} disabled={ajustar.isPending} aria-label={`Sacar el ajuste de ${a.jugador}`}
                onClick={() => ajustar.mutate({ quitar: a.id })}>Sacar</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={enviar} aria-label="Nuevo ajuste" className="grid grid-cols-1 md:grid-cols-[1fr_6rem_1fr_auto] gap-space-sm items-end">
        <Campo etiqueta="Jugador">
          <select value={jugadorId} onChange={(e) => setJugadorId(e.target.value)} required className={claseCampo()}>
            <option value="">Elegí</option>
            {tabla.filas.map((f) => <option key={f.jugadorId} value={f.jugadorId}>{f.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Puntos">
          <input type="number" min={-1000} max={1000} value={puntos} onChange={(e) => setPuntos(Number(e.target.value))} required className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Motivo">
          <input value={motivo} onChange={(e) => setMotivo(e.target.value)} required maxLength={200} className={claseCampo()} />
        </Campo>
        <button type="submit" className={botonChico} disabled={ajustar.isPending || puntos === 0}>Ajustar</button>
      </form>
    </div>
  )
}
