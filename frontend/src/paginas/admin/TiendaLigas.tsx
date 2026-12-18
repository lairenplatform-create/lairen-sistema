// B16: las ligas de la tienda. El dueño y los organizadores las crean con sus reglas, suman torneos como fechas
// y cargan ajustes con motivo. Las reglas no se cambian una vez arrancada (lo controla el back).

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useAjusteLiga, useArmarRepechaje, useCambioLigas, useEventosDeMiTienda, useMisLigas, useTablaLiga } from '../../api/consultas'
import type { DatosLiga, Liga, ReglasLiga } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { REGLAS_POR_DEFECTO, textoReglas, tipoLiga } from '../../torneo/liga'
import { Cargando, MensajeError } from '../../ui/Estados'
import { ErrorFormulario } from '../cuenta/piezas'
import { botonChico, claseCampo } from './estilos'
import { BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta } from './piezas'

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

const VACIA: DatosLiga = { nombre: '', oficial: false, paseNacional: false, clasifican: null, ...REGLAS_POR_DEFECTO }

function NuevaLiga() {
  const crear = useCambioLigas()
  return (
    <Tarjeta titulo="Nueva liga" icono="emoji_events"
      subtitulo="Lo que dejes en 0 no se usa. Las oficiales y las que dan pase al Nacional las aprueba el admin antes de verse.">
      <FormLiga nombre="Nueva liga" inicial={VACIA} texto="Crear liga" ocupado={crear.isPending} error={crear.error}
        enviar={(datos, listo) => crear.mutate({ crear: datos }, { onSuccess: listo })} />
    </Tarjeta>
  )
}

/** Crear o corregir una liga (B17: corregida, vuelve a revisión si la tiene que aprobar el admin). */
function FormLiga({ nombre, inicial, texto, ocupado, error, enviar }: {
  nombre: string; inicial: DatosLiga; texto: string; ocupado: boolean; error: unknown
  enviar: (datos: DatosLiga, listo: () => void) => void
}) {
  const [datos, setDatos] = useState<DatosLiga>(inicial)
  const mandar = (e: FormEvent) => {
    e.preventDefault()
    enviar({ ...datos, nombre: datos.nombre.trim() }, () => setDatos(inicial))
  }
  return (
      <form onSubmit={mandar} aria-label={nombre} className="flex flex-col gap-space-md">
        {!!error && <ErrorFormulario error={error} />}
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
        <div className="flex flex-wrap gap-space-md font-body-md text-body-md text-on-surface">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={datos.oficial} onChange={(e) => setDatos({ ...datos, oficial: e.target.checked })} />
            Oficial (8 fechas)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={datos.paseNacional} onChange={(e) => setDatos({ ...datos, paseNacional: e.target.checked })} />
            Da pase al Nacional
          </label>
          {datos.paseNacional && (
            <label className="flex items-center gap-2">
              Clasifican
              <input type="number" min={1} max={64} required value={datos.clasifican ?? ''} className={`${claseCampo()} w-20`}
                onChange={(e) => setDatos({ ...datos, clasifican: e.target.value ? Number(e.target.value) : null })} />
            </label>
          )}
        </div>
        <BotonPrincipal type="submit" icono="send" ocupado={ocupado}>{texto}</BotonPrincipal>
      </form>
  )
}

const ESTADO: Record<Liga['estado'], string> = { PENDIENTE: 'Esperando al admin', RECHAZADO: 'Rechazada', APROBADO: 'Aprobada' }

function PanelLiga({ liga, todas }: { liga: Liga; todas: Liga[] }) {
  const cambiar = useCambioLigas()
  const eventos = useEventosDeMiTienda().data ?? []
  const enAlguna = new Set(todas.flatMap((l) => l.fechas.map((f) => f.id)))
  const libres = eventos.filter((e) => e.tipo === 'TORNEO' && !enAlguna.has(e.id))
  const [eventoId, setEventoId] = useState('')
  const [editando, setEditando] = useState(false)
  const [cerrando, setCerrando] = useState(false)
  const repechaje = useArmarRepechaje() // acá y no en el form: el form se va al armarlo y el mensaje queda
  const abierta = !liga.cerrada
  const laCierraLaTienda = !liga.oficial && !liga.paseNacional && liga.estado === 'APROBADO'

  return (
    <Tarjeta titulo={liga.nombre} icono="emoji_events" subtitulo={`${tipoLiga(liga)} · ${textoReglas(liga.reglas).join(' · ')}`}
      acciones={<span className="flex gap-space-sm">
        {liga.estado === 'APROBADO' && <Link to={`/ligas/${liga.id}`} className={botonChico}>Ver tabla</Link>}
        {abierta && laCierraLaTienda && <button type="button" className={botonChico} onClick={() => setCerrando(true)}
          aria-label={`Cerrar ${liga.nombre}`}>Cerrar liga</button>}
        {!liga.arrancada && <button type="button" className={botonChico} onClick={() => setEditando(!editando)}
          aria-label={`Corregir ${liga.nombre}`}>Corregir</button>}
        {!liga.arrancada && <button type="button" className={botonChico} disabled={cambiar.isPending}
          aria-label={`Borrar ${liga.nombre}`} onClick={() => cambiar.mutate({ borrar: liga.id })}>Borrar</button>}
      </span>}>
      <p className="font-label-sm text-label-sm uppercase tracking-widest text-secondary">
        {liga.cerrada ? 'Cerrada' : ESTADO[liga.estado]}{liga.oficial && ` · ${liga.fechas.length}/8 fechas`}
        {abierta && liga.estado === 'APROBADO' && !laCierraLaTienda && ' · La cierra el admin'}
      </p>
      {cerrando && (
        <Confirmar titulo={`¿Cerrar ${liga.nombre}?`} textoConfirmar="Cerrar liga" ocupado={cambiar.isPending}
          confirmar={() => cambiar.mutate({ cerrar: liga.id }, { onSettled: () => setCerrando(false) })} cancelar={() => setCerrando(false)}>
          <p>Se guarda la tabla final y ya no se suman fechas ni ajustes. No se puede reabrir.</p>
          <p>Tienen que estar jugadas todas sus fechas: las que no se jueguen, sacalas antes.</p>
        </Confirmar>
      )}
      {liga.motivoRechazo && <p className="font-body-md text-body-md text-error">El admin la rechazó: {liga.motivoRechazo}. Corregila y volvé a mandarla.</p>}
      {editando && (
        <FormLiga nombre={`Corregir ${liga.nombre}`} texto="Guardar y mandar" ocupado={cambiar.isPending} error={null}
          inicial={{ nombre: liga.nombre, oficial: liga.oficial, paseNacional: liga.paseNacional, clasifican: liga.clasifican, ...liga.reglas }}
          enviar={(datos) => cambiar.mutate({ editar: liga.id, datos }, { onSuccess: () => setEditando(false) })} />
      )}
      {cambiar.error && <ErrorFormulario error={cambiar.error} />}
      {liga.repechajeId !== null && (
        <Link to={`/admin/tienda/eventos/${liga.repechajeId}`} className={`${botonChico} self-start`}>Ver repechaje</Link>
      )}
      {repechaje.data && <p role="status" className="font-body-md text-body-md text-on-surface">{repechaje.data.mensaje}</p>}
      {liga.repechajePendiente && <ArmarRepechaje liga={liga} armar={repechaje} />}
      <ul aria-label={`Fechas de ${liga.nombre}`} className="flex flex-col divide-y divide-surface-container font-body-md text-body-md">
        {liga.fechas.map((f, i) => (
          <li key={f.id} className="flex items-center justify-between gap-space-sm py-1.5">
            <span className="text-on-surface">Fecha {i + 1} · {f.nombre}</span>
            {abierta && f.estado === 'PROXIMA' && (
              <button type="button" className={botonChico} disabled={cambiar.isPending} aria-label={`Sacar ${f.nombre}`}
                onClick={() => cambiar.mutate({ liga: liga.id, sacar: f.id })}>Sacar</button>
            )}
          </li>
        ))}
      </ul>
      {abierta && libres.length > 0 && (!liga.oficial || liga.fechas.length < 8) && (
        <div className="flex gap-space-sm items-end">
          <Campo etiqueta="Sumar un torneo como fecha">
            <select value={eventoId} onChange={(e) => setEventoId(e.target.value)} className={claseCampo()}>
              <option value="">Elegí un torneo</option>
              {libres.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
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

/** B20: al cerrar una liga con pase, la tienda elige el día del repechaje (ahora o más tarde); quiénes juegan es automático. */
function ArmarRepechaje({ liga, armar }: { liga: Liga; armar: ReturnType<typeof useArmarRepechaje> }) {
  const [inicio, setInicio] = useState('')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    armar.mutate({ liga: liga.id, inicio })
  }
  return (
    <form onSubmit={enviar} aria-label={`Repechaje de ${liga.nombre}`} className="flex flex-col gap-space-sm">
      <h3 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Repechaje</h3>
      <p className="font-body-md text-body-md text-on-surface-variant">
        Juegan los 4 mejores de la tabla que no tienen pase (8 si la liga la jugaron 16 o más), en eliminación directa con
        cruces y byes al azar. El ganador va al Nacional. Elegí el día ahora o volvé más tarde.
      </p>
      {!!armar.error && <ErrorFormulario error={armar.error} />}
      <div className="flex gap-space-sm items-end">
        <Campo etiqueta="Día y hora">
          <input type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} className={claseCampo()} />
        </Campo>
        <button type="submit" className={botonChico} disabled={!inicio || armar.isPending}>Armar repechaje</button>
      </div>
    </form>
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
