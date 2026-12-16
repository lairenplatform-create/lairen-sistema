// Panel de la tienda → un evento en curso → Rondas (/admin/tienda/eventos/:eventoId/rondas).
// El sistema arma cada ronda (suizo y después el top cut); queda en borrador para que el juez la
// revise (puede intercambiar jugadores o volver a armarla) y la publique. Desde acá también se
// ajustan las rondas suizas, se marcan drops y se termina el evento. Con la ronda publicada, el juez
// larga el tiempo cuando quiere y carga o corrige los resultados que reportan los jugadores (S7).

import { useState } from 'react'
import { Link } from 'react-router'
import {
  useCantidadRondas, useDescartarBorrador, useDrop, useGenerarRonda, useIntercambiar, useLargarReloj, usePublicarRonda,
  useResultadoJuez, useRondas, useTerminarEvento,
} from '../../api/consultas'
import { RelojRonda } from '../../componentes/evento/RelojRonda'
import type { JugadorRef, MesaRonda, RondaPanel, Rondas } from '../../api/tipos'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { EstadoEvento } from '../../ui/EstadoEvento'
import { Icono } from '../../ui/Icono'
import { botonChico, claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Confirmar, Tarjeta, type Resultado } from './piezas'
import { PremiosDelJuez } from './PremiosDelJuez'
import { SancionesPanel } from './SancionesPanel'
import { nombreEvento, nombreRonda, paraGanar } from '../../torneo/evento'

export function TiendaRondas() {
  const id = useIdParam('eventoId')
  const rondas = useRondas(id)
  useTitulo(rondas.data ? `${nombreEvento(rondas.data.evento)} · Rondas` : 'Rondas')
  if (id === undefined) return <Vacio titulo="No existe ese evento" />
  if (rondas.isPending) return <Cargando texto="Cargando las rondas…" />
  if (rondas.isError) return <MensajeError error={rondas.error} reintentar={() => void rondas.refetch()} />
  return <Panel id={id} datos={rondas.data} />
}

function Panel({ id, datos }: { id: number; datos: Rondas }) {
  const [resultado, setResultado] = useState<Resultado>(null)
  const avisarError = (error: unknown) => setResultado({ tipo: 'error', error })
  const { evento } = datos

  return (
    <div className="flex flex-col gap-space-lg max-w-5xl">
      <Link to=".." relative="path" className="self-start flex items-center gap-1 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
        <Icono nombre="arrow_back" className="text-[18px]" /> Lista del evento
      </Link>
      <CabeceraAdmin titulo={`Rondas · ${nombreEvento(evento)}`}
        descripcion={`${evento.rondasSuizas ?? '—'} rondas suizas · ${evento.topCut ? `Top ${evento.topCut}` : 'Sin top'}${evento.corte && evento.corte !== evento.topCut ? ` (se juega top ${evento.corte})` : ''}.`} />
      <div className="flex flex-wrap items-center gap-space-sm">
        <EstadoEvento estado={evento.estado} />
        <Link to={`/eventos/${id}`} className="font-body-sm text-body-sm text-secondary hover:underline">Ver la página pública</Link>
      </div>
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {datos.aviso && (
        <p role="note" className="flex items-start gap-2 px-space-md py-space-sm border-l-[3px] border-secondary bg-surface-container-lowest font-body-md text-body-md text-on-surface">
          <Icono nombre="info" className="text-secondary" /> {datos.aviso}
        </p>
      )}

      <QueSigue id={id} datos={datos} avisarError={avisarError} avisar={setResultado} />
      {datos.borrador && <Borrador id={id} borrador={datos.borrador} bye={paraGanar(evento, datos.borrador.ronda)} avisarError={avisarError} />}
      {evento.corte === null && datos.siguiente !== 'TERMINADA' && <CantidadRondas id={id} datos={datos} avisarError={avisarError} />}
      <StandingPanel id={id} datos={datos} avisarError={avisarError} />
      {evento.estado === 'EN_CURSO' && <SancionesPanel id={id} datos={datos} avisarError={avisarError} />}
      {evento.estado === 'EN_CURSO' && <PremiosDelJuez id={id} jugadores={datos.jugadores} avisarError={avisarError} />}
      {datos.rondas.length > 0 && <Publicadas id={id} rondas={datos.rondas} paraGanar={(ronda) => paraGanar(evento, ronda)}
        esTop={(ronda) => evento.rondasSuizas !== null && ronda > evento.rondasSuizas} avisarError={avisarError} />}
    </div>
  )
}

function QueSigue({ id, datos, avisarError, avisar }: {
  id: number; datos: Rondas; avisarError: (e: unknown) => void; avisar: (r: Resultado) => void
}) {
  const generar = useGenerarRonda(id)
  const terminar = useTerminarEvento(id)
  const largar = useLargarReloj(id)
  const [confirmando, setConfirmando] = useState(false)
  const ultima = datos.rondas.at(-1)

  switch (datos.siguiente) {
    case 'GENERAR':
      return (
        <Tarjeta titulo="Qué sigue" icono="casino">
          <p className="font-body-md text-body-md text-on-surface-variant">
            {datos.rondas.length === 0 ? 'La primera ronda se arma al azar.' : 'Se arma según el standing, sin repetir rivales.'} Queda en borrador para que la revises antes de publicarla.
          </p>
          <BotonPrincipal type="button" icono="casino" ocupado={generar.isPending}
            onClick={() => generar.mutate(undefined, { onError: avisarError })}>
            Armar {datos.etiquetaSiguiente?.toLowerCase().startsWith('ronda') ? datos.etiquetaSiguiente.toLowerCase() : datos.etiquetaSiguiente}
          </BotonPrincipal>
        </Tarjeta>
      )
    case 'ESPERANDO_RESULTADOS': {
      const mesas = ultima?.mesas.filter((m) => m.b !== null) ?? []
      const listas = mesas.filter((m) => !m.enJuego).length
      return (
        <Tarjeta titulo="Qué sigue" icono="hourglass_top">
          <p className="font-body-md text-body-md text-on-surface">
            Esperando los resultados de la ronda {ultima?.etiqueta}: <strong>{listas} de {mesas.length}</strong> mesas terminadas.
          </p>
          {datos.reloj?.ronda === ultima?.ronda ? (
            <RelojRonda reloj={datos.reloj} />
          ) : (
            <BotonPrincipal type="button" icono="timer" ocupado={largar.isPending}
              onClick={() => largar.mutate(undefined, { onError: avisarError })}>
              Largar el tiempo
            </BotonPrincipal>
          )}
          <p className="font-body-sm text-body-sm text-outline">
            35 minutos de partida y después el tiempo adicional (10 minutos o 6 turnos). Los jugadores reportan desde su
            celular en "Mi mesa"; si alguna mesa no tiene cuenta o hay un error, cargá el resultado abajo, en la ronda.
          </p>
        </Tarjeta>
      )
    }
    case 'TERMINAR':
      return (
        <Tarjeta titulo="Qué sigue" icono="flag">
          <p className="font-body-md text-body-md text-on-surface-variant">Se jugaron todas las rondas. Revisá el standing y terminá el evento: queda definitivo y suma en las tablas.</p>
          <BotonPrincipal type="button" icono="flag" onClick={() => setConfirmando(true)}>Terminar evento</BotonPrincipal>
          {confirmando && (
            <Confirmar titulo="¿Terminar el evento?" textoConfirmar="Terminar" ocupado={terminar.isPending}
              confirmar={() => terminar.mutate(undefined, {
                onSuccess: () => { setConfirmando(false); avisar({ tipo: 'ok', texto: 'El evento terminó. Ya cuenta en las tablas.' }) },
                onError: (e) => { setConfirmando(false); avisarError(e) },
              })}
              cancelar={() => setConfirmando(false)}>
              <p>Gana <strong className="text-on-surface">{datos.jugadores[0]?.nombre}</strong>. El standing queda definitivo y suma en la tabla de la tienda y en la general.</p>
            </Confirmar>
          )}
        </Tarjeta>
      )
    case 'TERMINADA':
      return (
        <Tarjeta titulo="El evento terminó" icono="emoji_events">
          <p className="font-body-md text-body-md text-on-surface">Ganó <strong>{datos.jugadores[0]?.nombre}</strong>.</p>
        </Tarjeta>
      )
    default:
      return null
  }
}

function Borrador({ id, borrador, bye, avisarError }: {
  id: number; borrador: NonNullable<Rondas['borrador']>; bye: number; avisarError: (e: unknown) => void
}) {
  const intercambiar = useIntercambiar(id)
  const publicar = usePublicarRonda(id)
  const descartar = useDescartarBorrador(id)
  const generar = useGenerarRonda(id)
  const [elegido, setElegido] = useState<JugadorRef | null>(null)
  const ocupado = intercambiar.isPending || publicar.isPending || descartar.isPending || generar.isPending

  const tocar = (j: JugadorRef) => {
    if (!elegido) return setElegido(j)
    if (elegido.id === j.id) return setElegido(null)
    intercambiar.mutate({ a: elegido.id, b: j.id }, { onError: avisarError, onSettled: () => setElegido(null) })
  }
  const rearmar = () => descartar.mutate(undefined, {
    onSuccess: () => generar.mutate(undefined, { onError: avisarError }),
    onError: avisarError,
  })

  const jugador = (j: JugadorRef) => (
    <button type="button" disabled={ocupado} onClick={() => tocar(j)} aria-pressed={elegido?.id === j.id}
      className={`px-2 py-1 text-left font-body-md text-body-md transition-colors ${elegido?.id === j.id ? 'bg-secondary text-on-secondary' : 'hover:bg-surface-container-high text-on-surface'}`}>
      {j.nombre}
    </button>
  )

  return (
    <Tarjeta titulo={`${nombreRonda(borrador.etiqueta)} (borrador)`} icono="edit_note"
      subtitulo={elegido ? `Tocá con quién cambiar a ${elegido.nombre}` : 'Para cambiar a dos jugadores de lugar, tocá uno y después el otro'}>
      {borrador.repetidas.length > 0 && (
        <p role="alert" className="flex items-start gap-2 font-body-md text-body-md text-error">
          <Icono nombre="warning" /> Se repiten cruces de rondas anteriores: {borrador.repetidas.join(', ')}.
        </p>
      )}
      <ol aria-label="Mesas del borrador" className="flex flex-col divide-y divide-surface-container">
        {borrador.mesas.map((m) => (
          <li key={m.a.id} className="flex flex-wrap items-center gap-space-sm py-2">
            <span className="w-16 font-label-sm text-label-sm uppercase tracking-widest text-outline">{m.mesa ? `Mesa ${m.mesa}` : 'Bye'}</span>
            {jugador(m.a)}
            {m.b ? <><span className="text-outline">vs</span>{jugador(m.b)}</> : <span className="text-outline font-body-sm text-body-sm">(gana {bye}-0)</span>}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-space-sm">
        <BotonPrincipal type="button" icono="publish" ocupado={publicar.isPending} disabled={ocupado}
          onClick={() => publicar.mutate(undefined, { onError: avisarError })}>Publicar ronda</BotonPrincipal>
        <button type="button" disabled={ocupado} onClick={rearmar} className={`${botonChico} text-on-surface-variant`}>
          Volver a armar
        </button>
      </div>
    </Tarjeta>
  )
}

function CantidadRondas({ id, datos, avisarError }: { id: number; datos: Rondas; avisarError: (e: unknown) => void }) {
  const cambiar = useCantidadRondas(id)
  const [valor, setValor] = useState(String(datos.evento.rondasSuizas ?? ''))
  return (
    <Tarjeta titulo="Rondas suizas" icono="tune" subtitulo={`Van ${datos.rondasSuizasJugadas} de ${datos.evento.rondasSuizas}`}>
      <form className="flex flex-wrap items-end gap-space-sm" onSubmit={(e) => {
        e.preventDefault()
        cambiar.mutate(Number(valor), { onError: avisarError })
      }}>
        <label className="flex flex-col gap-1.5">
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Cantidad</span>
          <input type="number" min={1} max={15} required value={valor} onChange={(e) => setValor(e.target.value)} className={claseCampo('w-28')} />
        </label>
        <button type="submit" disabled={cambiar.isPending || Number(valor) === datos.evento.rondasSuizas} className={`${botonChico} text-secondary py-2`}>
          Cambiar
        </button>
      </form>
    </Tarjeta>
  )
}

function StandingPanel({ id, datos, avisarError }: { id: number; datos: Rondas; avisarError: (e: unknown) => void }) {
  const drop = useDrop(id)
  const puedeDrop = datos.siguiente !== 'TERMINADA' && datos.siguiente !== 'BORRADOR'
  return (
    <Tarjeta titulo="Standing" icono="leaderboard" subtitulo="Puntos del suizo; el top cut define los primeros puestos">
      <div className="overflow-x-auto">
        <table aria-label="Standing" className="w-full font-body-md text-body-md">
          <thead>
            <tr className="text-left font-label-sm text-label-sm uppercase tracking-widest text-outline">
              <th className="py-2 pr-2">#</th><th className="pr-2">Jugador</th><th className="pr-2">Pts</th>
              <th className="pr-2">V-D-E</th><th className="pr-2">OMW%</th><th />
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container">
            {datos.jugadores.map((j) => (
              <tr key={j.jugadorId} className={j.dropEnRonda !== null ? 'text-outline' : 'text-on-surface'}>
                <td className="py-2 pr-2">{j.posicion}</td>
                <td className="pr-2">{j.nombre}{j.dropEnRonda !== null && <span className="ml-2 font-label-sm text-label-sm uppercase">drop</span>}</td>
                <td className="pr-2">{j.puntos}</td>
                <td className="pr-2">{j.victorias}-{j.derrotas}-{j.empates}</td>
                <td className="pr-2">{(j.omw * 100).toFixed(1)}</td>
                <td className="text-right">
                  {puedeDrop && (
                    <button type="button" disabled={drop.isPending} aria-label={`${j.dropEnRonda === null ? 'Drop de' : 'Vuelve a jugar'} ${j.nombre}`}
                      onClick={() => drop.mutate({ inscripcionId: j.inscripcionId, drop: j.dropEnRonda === null }, { onError: avisarError })}
                      className={`${botonChico} ${j.dropEnRonda === null ? 'text-error' : 'text-secondary'}`}>
                      {j.dropEnRonda === null ? 'Drop' : 'Vuelve'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Tarjeta>
  )
}

function Publicadas({ id, rondas, paraGanar, esTop, avisarError }: {
  id: number; rondas: RondaPanel[]; paraGanar: (ronda: number) => number; esTop: (ronda: number) => boolean; avisarError: (e: unknown) => void
}) {
  const [corrigiendo, setCorrigiendo] = useState<number | null>(null)
  return (
    <Tarjeta titulo="Rondas publicadas" icono="list">
      {[...rondas].reverse().map((r) => (
        <details key={r.ronda} open={r === rondas.at(-1)} className="flex flex-col gap-1">
          <summary className="cursor-pointer font-title-md text-title-md text-on-surface">{nombreRonda(r.etiqueta)}</summary>
          <ul className="flex flex-col divide-y divide-surface-container">
            {r.mesas.map((m) => (
              <li key={m.a.id} className="flex flex-wrap items-center justify-between gap-space-sm py-1.5 font-body-md text-body-md">
                <span className="text-on-surface">
                  <span className="inline-block w-16 font-label-sm text-label-sm uppercase tracking-widest text-outline">{m.mesa ? `Mesa ${m.mesa}` : 'Bye'}</span>
                  {m.a.nombre}{m.b && <> <span className="text-outline">vs</span> {m.b.nombre}</>}
                </span>
                <span className="flex items-center gap-space-sm font-body-sm text-body-sm text-on-surface-variant">
                  <span>{estadoMesa(m)}{m.reportadoPor && <span className="text-outline"> · reportó {m.reportadoPor}</span>}</span>
                  {m.b && m.partidoId !== null && corrigiendo !== m.partidoId && (
                    <button type="button" className={botonChico} onClick={() => setCorrigiendo(m.partidoId)}
                      aria-label={`${m.enJuego ? 'Cargar' : 'Corregir'} el resultado de ${m.a.nombre} vs ${m.b.nombre}`}>
                      {m.enJuego ? 'Cargar' : 'Corregir'}
                    </button>
                  )}
                </span>
                {m.b && m.partidoId !== null && corrigiendo === m.partidoId && (
                  <Corregir id={id} mesa={m} paraGanar={paraGanar(r.ronda)} top={esTop(r.ronda)} avisarError={avisarError} cerrar={() => setCorrigiendo(null)} />
                )}
              </li>
            ))}
          </ul>
        </details>
      ))}
    </Tarjeta>
  )
}

function estadoMesa(m: MesaRonda): string {
  if (!m.b) return 'Bye'
  if (m.enJuego) return m.gamesA || m.gamesB ? `En juego (${m.gamesA}-${m.gamesB})` : 'En juego'
  const marcador = m.gamesA !== null && m.gamesB !== null ? ` ${Math.max(m.gamesA, m.gamesB)}-${Math.min(m.gamesA, m.gamesB)}` : ''
  if (m.ganadorId === null) return `Empate${marcador}`
  return `Gana ${m.ganadorId === m.a.id ? m.a.nombre : m.b.nombre}${marcador}`
}

/** Resultados posibles al mejor de 3, en games de A y de B. A 1 quedan 1-0, 0-0 y 0-1. */
const RESULTADOS: [number, number][] = [[2, 0], [2, 1], [1, 0], [1, 1], [0, 0], [0, 1], [1, 2], [0, 2]]

function Corregir({ id, mesa, paraGanar, top, avisarError, cerrar }: {
  id: number; mesa: MesaRonda; paraGanar: number; top: boolean; avisarError: (e: unknown) => void; cerrar: () => void
}) {
  const resultado = useResultadoJuez(id)
  const b = mesa.b!
  const posibles = RESULTADOS.filter(([x, y]) => Math.max(x, y) <= paraGanar && !(x === y && (top || x >= paraGanar)))
  const actual = mesa.enJuego ? 0 : Math.max(0, posibles.findIndex(([x, y]) => x === mesa.gamesA && y === mesa.gamesB))
  const [elegido, setElegido] = useState(actual)
  const nombre = ([x, y]: [number, number]) =>
    x === y ? `Empate ${x}-${y}` : x > y ? `Gana ${mesa.a.nombre} ${x}-${y}` : `Gana ${b.nombre} ${y}-${x}`
  const guardar = (games: [number, number] | null) =>
    resultado.mutate({ partidoId: mesa.partidoId!, games }, { onSuccess: cerrar, onError: avisarError })
  return (
    <form aria-label={`Resultado de ${mesa.a.nombre} vs ${b.nombre}`} className="basis-full flex flex-wrap items-center gap-space-sm py-1"
      onSubmit={(e) => { e.preventDefault(); guardar(posibles[elegido]) }}>
      <select aria-label="Resultado" className={`${claseCampo} max-w-64`} value={elegido} onChange={(e) => setElegido(Number(e.target.value))}>
        {posibles.map((r, i) => <option key={i} value={i}>{nombre(r)}</option>)}
      </select>
      <button type="submit" className={botonChico} disabled={resultado.isPending}>Guardar</button>
      {!mesa.enJuego && (
        <button type="button" className={botonChico} disabled={resultado.isPending} onClick={() => guardar(null)}>Borrar resultado</button>
      )}
      {mesa.enJuego && top && ( // B10: en el top no hay empate, la partida vuelve a 0-0 y 20 vidas
        <button type="button" className={botonChico} disabled={resultado.isPending} onClick={() => guardar(null)}>Empate: empezar de cero</button>
      )}
      <button type="button" className="font-body-sm text-body-sm text-on-surface-variant hover:underline" onClick={cerrar}>Cancelar</button>
    </form>
  )
}
