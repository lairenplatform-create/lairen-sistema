// Panel de la tienda → un evento en curso → Rondas (/admin/tienda/eventos/:eventoId/rondas).
// El sistema arma cada ronda (suizo y después el top cut); queda en borrador para que el juez la
// revise (puede intercambiar jugadores o volver a armarla) y la publique. Desde acá también se
// ajustan las rondas suizas, se marcan drops y se termina el evento. Con la ronda publicada, el juez
// larga el tiempo cuando quiere y carga o corrige los resultados que reportan los jugadores (S7).

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  useCantidadRondas, useDescartarBorrador, useDrop, useGenerarRonda, useIntercambiar, useLargarReloj, usePublicarRonda,
  useResultadoJuez, useRondas, useTerminarEvento,
} from '../../api/consultas'
import { RelojRonda } from '../../componentes/evento/RelojRonda'
import type { JugadorRef, MesaRonda, RondaPanel, Rondas } from '../../api/tipos'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { BOTON_SECUNDARIO } from '../../ui/clases'
import { CampoBusqueda, Chip } from '../../ui/filtros'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { Volver } from '../../ui/Volver'
import { botonChico, claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Confirmar, Tarjeta, type Resultado } from './piezas'
import { PremiosDelJuez } from './PremiosDelJuez'
import { SancionesPanel } from './SancionesPanel'
import { nombreRonda, paraGanar } from '../../torneo/evento'

export function TiendaRondas() {
  const id = useIdParam('eventoId')
  const rondas = useRondas(id)
  useTitulo(rondas.data ? `${rondas.data.evento.nombre} · Rondas` : 'Rondas')
  if (id === undefined) return <Vacio titulo="No existe ese evento" />
  if (rondas.isPending) return <Cargando texto="Cargando las rondas…" />
  if (rondas.isError) return <MensajeError error={rondas.error} reintentar={() => void rondas.refetch()} />
  return <Panel id={id} datos={rondas.data} />
}

function Panel({ id, datos }: { id: number; datos: Rondas }) {
  const [resultado, setResultado] = useState<Resultado>(null)
  const avisarError = (error: unknown) => setResultado({ tipo: 'error', error })
  const { evento } = datos
  const momento = evento.inicio ? momentoArgentina(evento.inicio) : null

  return (
    <div className="flex flex-col gap-space-lg">
      <Volver to="..">Lista del evento</Volver>
      <CabeceraAdmin titulo={evento.nombre} antes={momento ? `${momento.largo}, ${momento.hora}` : undefined}
        descripcion={`${evento.rondasSuizas ?? '—'} rondas suizas, ${evento.topCut ? `top ${evento.topCut}` : 'sin top'}${evento.corte && evento.corte !== evento.topCut ? ` (se juega top ${evento.corte})` : ''}`}
        acciones={<Link to={`/eventos/${id}`} className={BOTON_SECUNDARIO}>Página pública</Link>} />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {datos.aviso && (
        <p role="note" className="flex items-start gap-2 px-space-md py-space-sm border-l-[3px] border-secondary bg-surface-container-lowest text-[15px] text-on-surface">
          <Icono nombre="info" className="text-secondary" /> {datos.aviso}
        </p>
      )}

      <QueSigue id={id} datos={datos} avisarError={avisarError} avisar={setResultado} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_420px] gap-space-lg lg:gap-10 items-start">
        <div className="flex flex-col gap-space-lg min-w-0">
          {datos.borrador && <Borrador id={id} borrador={datos.borrador} bye={paraGanar(evento, datos.borrador.ronda)} avisarError={avisarError} />}
          {datos.rondas.length > 0 && <Publicadas id={id} rondas={datos.rondas} paraGanar={(ronda) => paraGanar(evento, ronda)}
            esTop={(ronda) => evento.rondasSuizas !== null && ronda > evento.rondasSuizas} avisarError={avisarError} />}
          {evento.estado === 'EN_CURSO' && <SancionesPanel id={id} datos={datos} avisarError={avisarError} />}
          {evento.estado === 'EN_CURSO' && <PremiosDelJuez id={id} jugadores={datos.jugadores} avisarError={avisarError} />}
        </div>
        <div className="flex flex-col gap-space-lg min-w-0">
          <StandingPanel id={id} datos={datos} avisarError={avisarError} />
          {evento.corte === null && datos.siguiente !== 'TERMINADA' && <CantidadRondas id={id} datos={datos} avisarError={avisarError} />}
        </div>
      </div>
    </div>
  )
}

/** El bloque dorado de arriba: qué tiene que hacer ahora el que lleva el evento. */
function Destacado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-4 p-space-md md:p-7 bg-gradient-to-br from-secondary-container to-surface-container-low to-60%">
      {children}
    </section>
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
        <Destacado titulo="Qué sigue">
          <p className="text-[15px] text-on-surface">
            {datos.rondas.length === 0 ? 'La primera ronda se arma al azar.' : 'Se arma según el standing, sin repetir rivales.'} Queda en borrador para que la revises antes de publicarla.
          </p>
          <BotonPrincipal type="button" ocupado={generar.isPending}
            onClick={() => generar.mutate(undefined, { onError: avisarError })}>
            Armar {datos.etiquetaSiguiente?.toLowerCase().startsWith('ronda') ? datos.etiquetaSiguiente.toLowerCase() : datos.etiquetaSiguiente}
          </BotonPrincipal>
        </Destacado>
      )
    case 'ESPERANDO_RESULTADOS': {
      const mesas = ultima?.mesas.filter((m) => m.b !== null) ?? []
      const listas = mesas.filter((m) => !m.enJuego).length
      return (
        <Destacado titulo="Qué sigue">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-col gap-3">
              <span className="text-[15px] text-on-surface">{nombreRonda(ultima?.etiqueta ?? '')}</span>
              {datos.reloj?.ronda === ultima?.ronda ? (
                <RelojRonda reloj={datos.reloj} />
              ) : (
                <BotonPrincipal type="button" ocupado={largar.isPending}
                  onClick={() => largar.mutate(undefined, { onError: avisarError })}>
                  Largar el tiempo
                </BotonPrincipal>
              )}
            </div>
            <p className="text-right text-[15px] text-on-surface-variant">
              Resultados<strong className="block font-headline-md text-[32px] leading-9 text-on-surface lining-nums">{listas} de {mesas.length}</strong>
            </p>
          </div>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            35 minutos de partida y después el tiempo adicional (10 minutos o 6 turnos). Los jugadores reportan desde su
            celular en "Mi partida"; si alguna mesa no tiene cuenta o hay un error, cargá el resultado abajo, en la ronda.
          </p>
        </Destacado>
      )
    }
    case 'TERMINAR':
      return (
        <Destacado titulo="Qué sigue">
          <p className="text-[15px] text-on-surface">Se jugaron todas las rondas. Revisá el standing y terminá el evento: queda definitivo y suma en las tablas.</p>
          <BotonPrincipal type="button" onClick={() => setConfirmando(true)}>Terminar evento</BotonPrincipal>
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
        </Destacado>
      )
    case 'TERMINADA':
      return (
        <Destacado titulo="El evento terminó">
          <p className="text-[15px] text-on-surface-variant">Ganó
            <strong className="flex items-center gap-2 font-headline-lg text-[40px] leading-tight text-primary"><Icono nombre="crown" relleno className="text-[32px]" />{datos.jugadores[0]?.nombre}</strong>
          </p>
          <p className="text-[15px] text-on-surface">El evento terminó y ya cuenta en las tablas.</p>
        </Destacado>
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
      className={`min-h-11 px-3 text-left text-[15px] font-semibold transition-colors ${elegido?.id === j.id ? 'bg-primary text-on-primary' : 'bg-surface-container-high hover:bg-surface-container-highest text-on-surface'}`}>
      {j.nombre}
    </button>
  )

  return (
    <Tarjeta titulo={`${nombreRonda(borrador.etiqueta)} (borrador)`}
      subtitulo={elegido ? `Tocá con quién cambiar a ${elegido.nombre}` : 'Para cambiar a dos jugadores de lugar, tocá uno y después el otro'}>
      {borrador.repetidas.length > 0 && (
        <p role="alert" className="flex items-start gap-2 font-body-md text-body-md text-error">
          <Icono nombre="warning" /> Se repiten cruces de rondas anteriores: {borrador.repetidas.join(', ')}.
        </p>
      )}
      <ol aria-label="Mesas del borrador" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest">
        {borrador.mesas.map((m) => (
          <li key={m.a.id} className="flex flex-wrap items-center gap-space-sm py-2">
            <span className="w-16 font-body-sm text-body-sm text-outline">{m.mesa ? `Mesa ${m.mesa}` : 'Bye'}</span>
            {jugador(m.a)}
            {m.b ? <><span className="text-outline">vs</span>{jugador(m.b)}</> : <span className="text-outline font-body-sm text-body-sm">(gana {bye}-0)</span>}
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-space-sm">
        <BotonPrincipal type="button" ocupado={publicar.isPending} disabled={ocupado}
          onClick={() => publicar.mutate(undefined, { onError: avisarError })}>Publicar ronda</BotonPrincipal>
        <button type="button" disabled={ocupado} onClick={rearmar} className={BOTON_SECUNDARIO}>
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
    <Tarjeta titulo="Rondas suizas" subtitulo={`Van ${datos.rondasSuizasJugadas} de ${datos.evento.rondasSuizas}`}>
      <form className="flex flex-wrap items-end gap-space-sm" onSubmit={(e) => {
        e.preventDefault()
        cambiar.mutate(Number(valor), { onError: avisarError })
      }}>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-semibold text-on-surface">Cantidad</span>
          <input type="number" min={1} max={15} required value={valor} onChange={(e) => setValor(e.target.value)} className={claseCampo('w-28')} />
        </label>
        <button type="submit" disabled={cambiar.isPending || Number(valor) === datos.evento.rondasSuizas} className={BOTON_SECUNDARIO}>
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
    <section aria-label="Posiciones" className="flex flex-col gap-2">
      <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">Posiciones</h2>
      <div className="overflow-x-auto">
        <table aria-label="Standing" className="w-full text-[15px] datos">
          <thead>
            <tr className="text-left font-body-sm text-body-sm text-outline [&_th]:font-normal">
              <th className="py-2 pr-2"><span className="sr-only">Puesto</span></th><th className="pr-2">Jugador</th><th className="pr-2">Pts</th>
              <th className="pr-2">V-D-E</th><th className="pr-2">OMW%</th><th />
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container-highest border-y border-surface-container-highest">
            {datos.jugadores.map((j) => (
              <tr key={j.jugadorId} className={j.dropEnRonda !== null ? 'text-outline' : 'text-on-surface'}>
                <td className="h-12 pr-2 text-outline">{j.posicion}.º</td>
                <td className="pr-2 font-semibold">{j.nombre}{j.dropEnRonda !== null && <span className="ml-2 font-label-sm text-label-sm">drop</span>}
                  {datos.sanciones.filter((s) => s.jugador === j.nombre).map((s) => (
                    <span key={s.id} className="block font-body-sm text-body-sm font-normal text-primary-fixed">{s.texto}</span>
                  ))}
                </td>
                <td className="pr-2 font-bold">{j.puntos}</td>
                <td className="pr-2">{j.victorias}-{j.derrotas}-{j.empates}</td>
                <td className="pr-2">{(j.omw * 100).toFixed(1)}</td>
                <td className="text-right">
                  {puedeDrop && (
                    <button type="button" disabled={drop.isPending} aria-label={`${j.dropEnRonda === null ? 'Drop de' : 'Vuelve a jugar'} ${j.nombre}`}
                      onClick={() => drop.mutate({ inscripcionId: j.inscripcionId, drop: j.dropEnRonda === null }, { onError: avisarError })}
                      className={`min-h-11 px-1 font-body-sm text-body-sm font-semibold hover:underline disabled:opacity-50 ${j.dropEnRonda === null ? 'text-error' : 'text-primary-fixed'}`}>
                      {j.dropEnRonda === null ? 'Drop' : 'Vuelve'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Publicadas({ id, rondas, paraGanar, esTop, avisarError }: {
  id: number; rondas: RondaPanel[]; paraGanar: (ronda: number) => number; esTop: (ronda: number) => boolean; avisarError: (e: unknown) => void
}) {
  const [corrigiendo, setCorrigiendo] = useState<number | null>(null)
  const [buscado, setBuscado] = useState('')
  const [elegida, setElegida] = useState<number | null>(null)
  const r = rondas.find((x) => x.ronda === elegida) ?? rondas.at(-1)!
  const texto = buscado.trim().toLowerCase()
  const mesas = r.mesas.filter((m) => !texto || String(m.mesa) === texto || [m.a, m.b].some((j) => j?.nombre.toLowerCase().includes(texto)))
  return (
    <section aria-label="Rondas publicadas" className="flex flex-col gap-3">
      <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">Mesas</h2>
      <div role="group" aria-label="Ronda" className="flex flex-wrap gap-1">
        {rondas.map((x) => (
          <Chip key={x.ronda} activo={x === r} elegir={() => { setElegida(x === rondas.at(-1) ? null : x.ronda); setCorrigiendo(null) }}>{nombreRonda(x.etiqueta)}</Chip>
        ))}
      </div>
      <CampoBusqueda etiqueta="Buscar mesa o jugador" texto="Mesa o jugador" valor={buscado} cambiar={setBuscado} />
      {mesas.length === 0 && <p className="text-[15px] text-on-surface-variant">Ninguna mesa coincide.</p>}
      <ul className="flex flex-col gap-1">
        {mesas.map((m) => (
          <li key={m.a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5 bg-surface-container-low">
            <span className="w-8 font-headline-sm text-headline-sm text-on-surface-variant lining-nums">{m.mesa ?? '–'}</span>
            <span className="flex-1 min-w-32 flex flex-col text-[15px]">
              <Lado mesa={m} jugador={m.a} />
              {m.b && <Lado mesa={m} jugador={m.b} />}
            </span>
            <span className={`font-body-sm text-body-sm ${m.enJuego ? 'font-semibold text-primary-fixed' : 'text-on-surface-variant'}`}>
              {estadoMesa(m)}{m.reportadoPor && <span className="text-outline"> · reportó {m.reportadoPor}</span>}
            </span>
            {m.b && m.partidoId !== null && corrigiendo !== m.partidoId && (
              <button type="button" className={botonChico} onClick={() => setCorrigiendo(m.partidoId)}
                aria-label={`${m.enJuego ? 'Cargar' : 'Corregir'} el resultado de ${m.a.nombre} vs ${m.b.nombre}`}>
                {m.enJuego ? 'Cargar' : 'Corregir'}
              </button>
            )}
            {m.b && m.partidoId !== null && corrigiendo === m.partidoId && (
              <Corregir id={id} mesa={m} paraGanar={paraGanar(r.ronda)} top={esTop(r.ronda)} avisarError={avisarError} cerrar={() => setCorrigiendo(null)} />
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/** El que ganó va en dorado con la corona; el que perdió, apagado. */
function Lado({ mesa, jugador }: { mesa: MesaRonda; jugador: JugadorRef }) {
  const gano = !mesa.enJuego && mesa.ganadorId === jugador.id
  const perdio = !mesa.enJuego && mesa.ganadorId !== null && !gano
  return (
    <span className={`flex items-center gap-1.5 ${gano ? 'font-semibold text-primary' : perdio ? 'text-on-surface-variant' : 'font-semibold text-on-surface'}`}>
      {jugador.nombre}{gano && mesa.b && <Icono nombre="crown" relleno className="text-[16px]" />}
    </span>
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
      <select aria-label="Resultado" className={claseCampo('max-w-64')} value={elegido} onChange={(e) => setElegido(Number(e.target.value))}>
        {posibles.map((r, i) => <option key={i} value={i}>{nombre(r)}</option>)}
      </select>
      <button type="submit" className={botonChico} disabled={resultado.isPending}>Guardar</button>
      {!mesa.enJuego && (
        <button type="button" className={botonChico} disabled={resultado.isPending} onClick={() => guardar(null)}>Borrar resultado</button>
      )}
      {mesa.enJuego && top && ( // B10: en el top no hay empate, la partida vuelve a 0-0 y 20 vidas
        <button type="button" className={botonChico} disabled={resultado.isPending} onClick={() => guardar(null)}>Empate: empezar de cero</button>
      )}
      <button type="button" className="min-h-10 px-2 font-body-sm text-body-sm text-on-surface-variant hover:underline" onClick={cerrar}>Cancelar</button>
    </form>
  )
}
