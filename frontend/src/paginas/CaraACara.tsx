// Cara a cara entre dos jugadores.
// Marcador de victorias y empates entre los dos, comparación general y el historial de sus partidos.
// Cada partido es a un juego: sin marcador de games. Sin foto, arquetipo, DCI ni racha (el back no los tiene),
// y sin botón para dar vuelta los lados.
// Colores de cada lado: oro para el jugador, plata para el rival.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useCaraACara, usePerfil, useTiendas } from '../api/consultas'
import type { CaraACara as Datos, LadoCaraACara, Perfil, PartidoJugador, Tienda } from '../api/tipos'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { nombreEvento, nombreRonda } from '../torneo/evento'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { inicial, porcentaje } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { heraldica } from '../ui/tiendas'
import { NoEncontrada } from './Errores'

const ORO = { texto: 'text-secondary', fondo: 'bg-secondary', borde: 'border-secondary', suave: 'bg-secondary/15' }
const PLATA = { texto: 'text-[#e4e4e7]', fondo: 'bg-[#a1a1aa]', borde: 'border-[#a1a1aa]', suave: 'bg-[#a1a1aa]/15' }

export function CaraACara() {
  const id = useIdParam('jugadorId')
  const rivalId = useIdParam('rivalId')
  const cara = useCaraACara(id, rivalId)
  const titulo = cara.data ? `${cara.data.jugador.jugador.nombre} vs ${cara.data.rival.jugador.nombre}` : 'Cara a cara'
  useTitulo(titulo)

  if (id === undefined || rivalId === undefined || (cara.error instanceof ApiError && cara.error.status === 404)) return <NoEncontrada />
  if (id === rivalId) {
    return (
      <section className="contenedor py-space-xl">
        <Vacio titulo="Es el mismo jugador">
          <Link to={`/jugadores/${id}`} className="text-primary hover:underline">Volver a su perfil</Link>
        </Vacio>
      </section>
    )
  }
  if (cara.isPending) return <Cargando texto="Cargando el cara a cara…" />
  if (cara.isError || !cara.data) {
    return <section className="contenedor py-space-xl"><MensajeError error={cara.error} reintentar={() => void cara.refetch()} /></section>
  }
  return <Contenido datos={cara.data} />
}

function Contenido({ datos }: { datos: Datos }) {
  const { jugador, rival, empates, partidos } = datos
  const { data: perfilJ } = usePerfil(jugador.jugador.id)
  const { data: perfilR } = usePerfil(rival.jugador.id)
  const { data: tiendas = [] } = useTiendas()
  const jugados = jugador.victorias + rival.victorias + empates

  return (
    <div className="flex flex-col w-full">
      <div className="w-full bg-surface-container-lowest">
        <div className="contenedor py-3">
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
            <span className="text-primary-container">● Cara a cara</span> / Temporada I
          </span>
        </div>
      </div>

      {/* Duelo */}
      <section className="w-full relative overflow-hidden">
        <div className="absolute top-0 left-1/4 w-80 h-80 bg-secondary/10 blur-[110px] pointer-events-none rounded-full" />
        <div className="absolute top-0 right-1/4 w-80 h-80 bg-primary-container/10 blur-[110px] pointer-events-none rounded-full" />
        <div className="contenedor relative py-space-lg md:py-space-xl flex flex-col items-center gap-space-lg">
          <span className="font-label-sm text-label-sm uppercase tracking-[0.3em] text-outline">Historial entre los dos</span>
          <div className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-space-sm md:gap-space-lg">
            <Lado lado={jugador} color={ORO} alinear="derecha" />
            <div className="flex flex-col items-center gap-1">
              <Icono nombre="swords" className="text-primary-container text-[32px] md:text-[44px]" />
              <span className="font-headline-md text-headline-md text-on-surface">VS</span>
            </div>
            <Lado lado={rival} color={PLATA} alinear="izquierda" />
          </div>

          {/* Marcador */}
          <div aria-label="Marcador" className="w-full max-w-2xl bg-surface-container-lowest p-space-md flex flex-col gap-space-md relative overflow-hidden">
            <div className="grid grid-cols-3 items-center text-center">
              <Contador titulo={`Victorias de ${nombreDePila(jugador)}`} valor={jugador.victorias} total={jugados} color={ORO} />
              <div className="flex flex-col items-center gap-1 bg-surface-container py-2 mx-auto px-space-md">
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Empates</span>
                <span className="font-headline-md text-headline-md text-on-surface datos">{empates}</span>
              </div>
              <Contador titulo={`Victorias de ${nombreDePila(rival)}`} valor={rival.victorias} total={jugados} color={PLATA} />
            </div>
            <span className="text-center font-label-sm text-label-sm uppercase tracking-widest text-outline">
              {partidos.length === 0 ? 'Todavía no se enfrentaron' : `${partidos.length} ${partidos.length === 1 ? 'partido' : 'partidos'} entre ellos`}
            </span>
            <Barra izquierda={jugador.victorias} derecha={rival.victorias} medio={empates} />
          </div>
        </div>
      </section>

      {/* Comparación general */}
      <section aria-label="Comparación" className="w-full bg-surface-container-lowest py-space-xl">
        <div className="contenedor flex flex-col gap-space-md">
          <div>
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">En todo el torneo</span>
            <h2 className="font-headline-md text-headline-md md:font-headline-lg md:text-headline-lg text-on-surface">Comparación</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-space-sm">
            <Comparacion titulo="% de victorias" icono="trophy" jugador={perfilJ} rival={perfilR}
              valor={(p) => p.porcentajeVictorias ?? 0} texto={(p) => (p.porcentajeVictorias === null ? '—' : `${p.porcentajeVictorias}%`)}
              pie={(p) => `${p.record.victorias}V · ${p.record.derrotas}D · ${p.record.empates}E`} />
            <Comparacion titulo="Puntos en la general" icono="military_tech" jugador={perfilJ} rival={perfilR}
              valor={(p) => p.totalGeneral} texto={(p) => `${p.totalGeneral} pts`}
              pie={(p) => (p.posicionGeneral ? `Puesto ${p.posicionGeneral}` : 'Sin puesto')} />
            <Comparacion titulo="Promedio de oponente" icono="analytics" jugador={perfilJ} rival={perfilR}
              valor={(p) => p.promedioOponente ?? 0} texto={(p) => porcentaje(p.promedioOponente)}
              pie={(p) => `${p.eventosJugados} eventos jugados`} />
          </div>
        </div>
      </section>

      {/* Historial */}
      <section aria-label="Historial de enfrentamientos" className="contenedor py-space-xl flex flex-col gap-space-md">
        <div>
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">Partido por partido</span>
          <h2 className="font-headline-md text-headline-md md:font-headline-lg md:text-headline-lg text-on-surface">Historial de enfrentamientos</h2>
        </div>
        {partidos.length === 0 ? (
          <Vacio titulo="Nunca se enfrentaron">Cuando les toque jugar entre ellos, el partido aparece acá.</Vacio>
        ) : (
          <ul className="flex flex-col gap-space-xs">
            {partidos.map((p) => (
              <li key={`${p.eventoId}-${p.ronda}`}>
                <FilaPartido partido={p} jugador={jugador} rival={rival} tienda={tiendas.find((t) => t.id === p.tiendaId)} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

type Color = typeof ORO

const nombreDePila = (l: LadoCaraACara) => l.jugador.nombre.split(' ')[0]

function Lado({ lado, color, alinear }: { lado: LadoCaraACara; color: Color; alinear: 'derecha' | 'izquierda' }) {
  const derecha = alinear === 'derecha'
  return (
    <Link to={`/jugadores/${lado.jugador.id}`}
      className={`group flex flex-col md:flex-row items-center gap-space-sm md:gap-space-md ${derecha ? 'md:flex-row-reverse md:text-right' : 'md:text-left'} text-center`}>
      <span className={`w-16 h-20 md:w-24 md:h-28 shrink-0 bg-gradient-to-b from-surface-container-high to-surface-container flex items-center justify-center border-b-4 ${color.borde}`}>
        <span className={`font-display-hero-mobile text-display-hero-mobile md:font-display-hero md:text-display-hero leading-none ${color.texto}`}>
          {inicial(lado.jugador.nombre)}
        </span>
      </span>
      <span className="flex flex-col gap-1 min-w-0">
        {lado.posicionGeneral !== null && (
          <span className={`self-center ${derecha ? 'md:self-end' : 'md:self-start'} px-2 py-0.5 font-label-sm text-label-sm uppercase tracking-widest ${color.suave} ${color.texto}`}>
            Puesto {lado.posicionGeneral}
          </span>
        )}
        <span className="font-headline-sm text-headline-sm md:font-display-hero-mobile md:text-display-hero-mobile text-on-surface group-hover:text-primary transition-colors">
          {lado.jugador.nombre}
        </span>
        <span className="font-body-sm text-body-sm md:font-body-md md:text-body-md text-on-surface-variant datos">
          <span className={color.texto}>{lado.totalGeneral} pts</span> en la general
        </span>
      </span>
    </Link>
  )
}

function Contador({ titulo, valor, total, color }: { titulo: string; valor: number; total: number; color: Color }) {
  return (
    <div className="flex flex-col items-center gap-1 min-w-0">
      <span className={`font-label-sm text-label-sm uppercase tracking-widest ${color.texto} truncate max-w-full`}>
        <span className="md:hidden">Victorias</span>
        <span className="hidden md:inline">{titulo}</span>
      </span>
      <span className={`font-display-hero-mobile text-display-hero-mobile md:font-display-hero md:text-display-hero leading-none ${color.texto} datos`}>{valor}</span>
      <span className="font-body-sm text-body-sm text-outline">{total ? `${Math.round((valor * 100) / total)}% de los partidos` : '—'}</span>
    </div>
  )
}

/** Barra repartida entre el jugador (oro), los empates (gris) y el rival (plata). */
function Barra({ izquierda, derecha, medio = 0 }: { izquierda: number; derecha: number; medio?: number }) {
  const total = izquierda + derecha + medio
  if (total === 0) return <div className="h-1.5 w-full bg-surface-container" />
  return (
    <div aria-hidden="true" className="h-1.5 w-full flex gap-0.5">
      <div className={ORO.fondo} style={{ width: `${(izquierda * 100) / total}%` }} />
      {medio > 0 && <div className="bg-outline-variant" style={{ width: `${(medio * 100) / total}%` }} />}
      <div className={PLATA.fondo} style={{ width: `${(derecha * 100) / total}%` }} />
    </div>
  )
}

function Comparacion({ titulo, icono, jugador, rival, valor, texto, pie }: {
  titulo: string
  icono: string
  jugador: Perfil | undefined
  rival: Perfil | undefined
  valor: (p: Perfil) => number
  texto: (p: Perfil) => ReactNode
  pie: (p: Perfil) => string
}) {
  return (
    <article aria-label={titulo} className="bg-surface-container-low p-space-md flex flex-col gap-space-sm">
      <span className="flex items-center justify-between font-label-sm text-label-sm uppercase tracking-widest text-outline">
        {titulo} <Icono nombre={icono} className="text-[18px]" />
      </span>
      {jugador && rival ? (
        <>
          <div className="flex items-baseline justify-between datos">
            <span className={`font-headline-md text-headline-md ${ORO.texto}`}>{texto(jugador)}</span>
            <span className={`font-headline-md text-headline-md ${PLATA.texto}`}>{texto(rival)}</span>
          </div>
          <Barra izquierda={valor(jugador)} derecha={valor(rival)} />
          <div className="flex justify-between font-body-sm text-body-sm text-outline">
            <span>{pie(jugador)}</span>
            <span>{pie(rival)}</span>
          </div>
        </>
      ) : (
        <span className="font-body-md text-body-md text-outline">Cargando…</span>
      )}
    </article>
  )
}

function FilaPartido({ partido: p, jugador, rival, tienda }: {
  partido: PartidoJugador
  jugador: LadoCaraACara
  rival: LadoCaraACara
  tienda: Tienda | undefined
}) {
  const enJuego = p.resultado === 'EN_JUEGO'
  const ganador = p.resultado === 'VICTORIA' ? jugador : p.resultado === 'DERROTA' ? rival : null
  const color = ganador === jugador ? ORO : PLATA

  return (
    <Link to={`/eventos/${p.eventoId}`}
      className="grid grid-cols-[1fr_auto] md:grid-cols-[10rem_1fr_auto] items-center gap-x-space-md gap-y-1 bg-surface-container-low hover:bg-surface-container p-space-md transition-colors">
      <span className="flex flex-col">
        <span className={`font-label-sm text-label-sm uppercase tracking-widest ${enJuego ? 'text-primary-container' : 'text-outline'}`}>
          {enJuego ? '● En juego' : 'Finalizado'}
        </span>
        <span className="font-title-md text-title-md text-on-surface">{nombreEvento(p)}</span>
        <span className="font-body-sm text-body-sm text-outline">{nombreRonda(p.etiquetaRonda)}{p.mesa ? ` · Mesa ${p.mesa}` : ''}</span>
      </span>
      <span className="md:order-last justify-self-end">
        {ganador ? (
          <span className={`flex items-center gap-1.5 px-3 py-1.5 font-label-sm text-label-sm uppercase tracking-widest ${color.suave} ${color.texto}`}>
            <Icono nombre="emoji_events" relleno className="text-[16px]" /> Ganó {ganador.jugador.nombre}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-container-high font-label-sm text-label-sm uppercase tracking-widest text-on-surface-variant">
            {enJuego ? 'Sin resultado todavía' : <><Icono nombre="balance" className="text-[16px]" /> Empate</>}
          </span>
        )}
      </span>
      <span className="col-span-2 md:col-span-1 flex items-center gap-1.5 font-body-md text-body-md text-on-surface-variant">
        <span className={`w-2 h-2 rounded-full ${heraldica(tienda?.regla).punto}`} /> {p.tienda}
      </span>
    </Link>
  )
}
