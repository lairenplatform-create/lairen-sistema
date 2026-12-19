// Perfil del jugador.
// Sin foto, arquetipo, ID DCI ni mazos (el back no los tiene). En lugar de la "tienda insignia" va la tienda
// donde más puntos hizo. Los enfrentamientos son a un partido (sin games).

import { useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { ApiError } from '../api/cliente'
import { usePartidos, usePerfil, useTiendas } from '../api/consultas'
import type { EventoJugado, PartidoJugador, Perfil as DatosPerfil, ResultadoPartido, Tienda } from '../api/tipos'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { nombreRonda, textoRecord } from '../torneo/evento'
import { rivalidadesDe, type Rivalidad } from '../torneo/rivales'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { EstadoEvento } from '../ui/EstadoEvento'
import { inicial, porcentaje } from '../ui/formato'
import { IconoBiberon } from '../ui/IconoBiberon'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { Selector } from '../ui/Selector'
import { heraldica } from '../ui/tiendas'
import { NoEncontrada } from './Errores'

export function Perfil() {
  const id = useIdParam('jugadorId')
  const perfil = usePerfil(id)
  useTitulo(perfil.data?.nombre ?? 'Jugador')

  if (id === undefined || (perfil.error instanceof ApiError && perfil.error.status === 404)) return <NoEncontrada />
  if (perfil.isPending) return <Cargando texto="Cargando el perfil…" />
  if (perfil.isError || !perfil.data) {
    return <section className="contenedor py-space-xl"><MensajeError error={perfil.error} reintentar={() => void perfil.refetch()} /></section>
  }
  // Una cuenta unida a otra muestra el perfil del principal: la URL pasa a ser la suya
  if (perfil.data.id !== id) return <Navigate to={`/jugadores/${perfil.data.id}`} replace />

  return <ContenidoPerfil perfil={perfil.data} />
}

function ContenidoPerfil({ perfil }: { perfil: DatosPerfil }) {
  const { data: tiendas = [] } = useTiendas()
  return (
    <div className="flex flex-col w-full">
      <Cabecera perfil={perfil} tiendas={tiendas} />
      <div className="contenedor py-space-lg flex flex-col gap-space-lg">
        <Metricas perfil={perfil} />
        <Rivales jugadorId={perfil.id} />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
          <div className="lg:col-span-5"><PuntosPorTienda perfil={perfil} tiendas={tiendas} /></div>
          <div className="lg:col-span-7"><Historial historial={perfil.historial} tiendas={tiendas} /></div>
        </div>
        <Enfrentamientos perfil={perfil} tiendas={tiendas} />
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ cabecera

function Cabecera({ perfil, tiendas }: { perfil: DatosPerfil; tiendas: Tienda[] }) {
  const fuerte = [...perfil.porTienda].sort((a, b) => b.puntosBrutos - a.puntosBrutos)[0]
  const tiendaFuerte = fuerte?.puntosBrutos ? tiendas.find((t) => t.id === fuerte.tiendaId) : undefined
  const lider = perfil.posicionGeneral === 1

  return (
    <section className="w-full relative overflow-hidden bg-surface-container-lowest">
      <div className="absolute -top-24 right-1/3 w-96 h-96 bg-primary-container/10 blur-[120px] pointer-events-none rounded-full" />
      <div className="contenedor relative py-space-lg md:py-space-xl flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
        <div className="flex flex-col md:flex-row items-center md:items-center gap-space-md text-center md:text-left">
          <div className={`relative shrink-0 w-24 h-28 bg-gradient-to-b from-surface-container-high to-surface-container flex flex-col items-center justify-center border-b-4 ${lider ? 'border-secondary' : 'border-outline-variant'}`}>
            {lider && <Icono nombre="trophy" relleno className="text-secondary text-[28px]" />}
            <span className={`font-display-hero-mobile text-display-hero-mobile leading-none ${lider ? 'text-secondary' : 'text-on-surface'}`}>
              {inicial(perfil.nombre)}
            </span>
          </div>
          <div className="flex flex-col gap-space-xs items-center md:items-start">
            <div className="flex flex-wrap justify-center md:justify-start gap-space-xs">
              {perfil.pasesNacional.length > 0 && (
                <span title={perfil.pasesNacional.join(' · ')}
                  className="flex items-center gap-1 px-2 py-1 bg-secondary text-on-secondary font-label-sm text-label-sm uppercase tracking-widest">
                  <Icono nombre="verified" className="text-[14px]" /> Clasificado al Nacional · {perfil.pasesNacional[0]}
                </span>
              )}
              {perfil.pasesConclave.length > 0 && (
                <span title={perfil.pasesConclave.join(' · ')}
                  className="flex items-center gap-1 px-2 py-1 bg-secondary text-on-secondary font-label-sm text-label-sm uppercase tracking-widest">
                  <Icono nombre="verified" className="text-[14px]" /> Clasificado al Cónclave · {perfil.pasesConclave[0]}
                </span>
              )}
              {perfil.clasificatorioGratis && (
                <span className="flex items-center gap-1 px-2 py-1 bg-secondary/15 text-secondary font-label-sm text-label-sm uppercase tracking-widest">
                  <Icono nombre="confirmation_number" className="text-[14px]" /> Un Clasificatorio gratis
                </span>
              )}
              {perfil.nacional && (
                <Link to={`/eventos/${perfil.nacional.eventoId}`}
                  className="flex items-center gap-1 px-2 py-1 bg-secondary/15 text-secondary font-label-sm text-label-sm uppercase tracking-widest hover:underline">
                  <Icono nombre="emoji_events" className="text-[14px]" /> {perfil.nacional.posicion}° en {perfil.nacional.evento}
                </Link>
              )}
              {perfil.posicionGeneral !== null && (
                <span className="flex items-center gap-1 px-2 py-1 bg-secondary/15 text-secondary font-label-sm text-label-sm uppercase tracking-widest">
                  <Icono nombre="military_tech" className="text-[14px]" /> #{perfil.posicionGeneral} en la general
                </span>
              )}
              {tiendaFuerte && (
                <Link to={`/tiendas/${tiendaFuerte.id}`}
                  className={`flex items-center gap-1.5 px-2 py-1 bg-surface-container font-label-sm text-label-sm uppercase tracking-widest ${heraldica(tiendaFuerte.regla).texto}`}>
                  <LogoTienda regla={tiendaFuerte.regla} className="h-4 w-4" /> Su tienda fuerte: {tiendaFuerte.nombre}
                </Link>
              )}
            </div>
            <h1 className="font-display-hero-mobile text-display-hero-mobile md:font-display-hero md:text-display-hero text-on-surface">{perfil.nombre}</h1>
          </div>
        </div>

        <div className="flex items-baseline lg:flex-col lg:items-start justify-between gap-1 bg-surface-container-low px-space-md py-3 lg:px-space-lg lg:py-space-md">
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Total en la general</span>
          <span className="datos">
            <span className="font-display-hero-mobile text-display-hero-mobile text-secondary">{perfil.totalGeneral}</span>
            <span className="font-label-md text-label-md text-outline uppercase"> pts</span>
          </span>
        </div>
      </div>
    </section>
  )
}

// ------------------------------------------------------------------ métricas

function Metricas({ perfil }: { perfil: DatosPerfil }) {
  const asistencia = perfil.eventosDisputados ? Math.round((perfil.eventosJugados * 100) / perfil.eventosDisputados) : 0
  const r = perfil.record
  return (
    <div className="grid grid-cols-3 gap-space-xs md:gap-space-md">
      <Metrica riel="border-secondary" titulo="Promedio de oponente" tituloCorto="OMW%" icono="analytics"
        valor={porcentaje(perfil.promedioOponente)} pie="En los eventos que cuentan" />
      <Metrica riel="border-primary-container" titulo="Eventos jugados" tituloCorto="Eventos" icono="event_available"
        valor={<>{perfil.eventosJugados}<span className="font-title-md text-title-md text-outline"> /{perfil.eventosDisputados}</span></>}
        pie={`${asistencia}% de asistencia`} />
      <Metrica riel="border-antigua" titulo="% de victorias" tituloCorto="Victorias" icono="trophy"
        valor={perfil.porcentajeVictorias === null ? '—' : `${perfil.porcentajeVictorias}%`}
        pie={`${r.victorias}V · ${r.derrotas}D · ${r.empates}E${r.byes ? ` · ${r.byes} bye` : ''}`} />
    </div>
  )
}

function Metrica({ riel, titulo, tituloCorto, icono, valor, pie }: {
  riel: string
  titulo: string
  tituloCorto: string
  icono: string
  valor: ReactNode
  pie: string
}) {
  return (
    <div className={`bg-surface-container-low p-3 md:p-space-md border-l-2 md:border-l-4 ${riel} flex flex-col gap-space-sm`}>
      <span className="flex items-center justify-between font-label-sm text-label-sm uppercase tracking-widest text-outline">
        <span className="hidden md:inline">{titulo}</span>
        <span className="md:hidden">{tituloCorto}</span>
        <Icono nombre={icono} className="hidden md:inline text-[18px]" />
      </span>
      <span className="font-headline-md text-headline-md md:font-headline-lg md:text-headline-lg text-on-surface datos">{valor}</span>
      <span className="font-body-sm text-body-sm text-on-surface-variant">{pie}</span>
    </div>
  )
}

// ---------------------------------------------------------------- rivales

function Rivales({ jugadorId }: { jugadorId: number }) {
  const { data } = usePartidos(jugadorId)
  if (!data) return null
  const r = rivalidadesDe(data)
  return (
    <section aria-label="Rivales" className="grid grid-cols-1 md:grid-cols-3 gap-space-xs md:gap-space-md">
      <TarjetaRival titulo="Su hijo" descripcion="Al que más veces le ganó" icono={<IconoBiberon />} color="text-secondary" riel="border-secondary"
        jugadorId={jugadorId} rivalidad={r.hijo} detalle={(x) => `Le ganó ${x.victorias} ${x.victorias === 1 ? 'vez' : 'veces'}`} />
      <TarjetaRival titulo="Su papá" descripcion="Contra quien más perdió" icono={<Icono nombre="skull" relleno className="text-[22px]" />} color="text-error" riel="border-error"
        jugadorId={jugadorId} rivalidad={r.bestiaNegra} detalle={(x) => `Perdió ${x.derrotas} ${x.derrotas === 1 ? 'vez' : 'veces'}`} />
      <TarjetaRival titulo="La fija" descripcion="Contra quien más jugó" icono={<Icono nombre="swords" relleno className="text-[22px]" />} color="text-primary-container" riel="border-primary-container"
        jugadorId={jugadorId} rivalidad={r.masFrecuente} detalle={(x) => `${x.partidos} ${x.partidos === 1 ? 'partido' : 'partidos'}`} />
    </section>
  )
}

function TarjetaRival({ titulo, descripcion, icono, color, riel, jugadorId, rivalidad, detalle }: {
  titulo: string
  descripcion: string
  icono: ReactNode
  color: string
  riel: string
  jugadorId: number
  rivalidad: Rivalidad | null
  detalle: (r: Rivalidad) => string
}) {
  return (
    <article aria-label={titulo} className={`bg-surface-container-low p-space-md border-t-2 ${riel} flex flex-col gap-space-sm`}>
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col">
          <span className={`font-label-sm text-label-sm uppercase tracking-widest ${color}`}>{titulo}</span>
          <span className="font-body-sm text-body-sm text-outline">{descripcion}</span>
        </div>
        <span className={`shrink-0 ${color}`}>{icono}</span>
      </div>
      {rivalidad ? (
        <Link to={`/jugadores/${jugadorId}/vs/${rivalidad.rival.id}`} className="group flex items-center gap-space-sm min-w-0">
          <span aria-hidden="true" className="w-10 h-10 shrink-0 bg-surface-container-high flex items-center justify-center font-serif text-title-md text-secondary">
            {inicial(rivalidad.rival.nombre)}
          </span>
          <span className="flex flex-col min-w-0">
            <span className="font-title-md text-title-md text-on-surface truncate group-hover:text-primary transition-colors">{rivalidad.rival.nombre}</span>
            <span className="font-body-sm text-body-sm text-on-surface-variant datos">
              {detalle(rivalidad)} · {rivalidad.victorias}-{rivalidad.derrotas}-{rivalidad.empates} entre ellos
            </span>
          </span>
        </Link>
      ) : (
        <span className="font-body-md text-body-md text-outline">Todavía nadie</span>
      )}
    </article>
  )
}

// ------------------------------------------------------------ puntos por tienda

function PuntosPorTienda({ perfil, tiendas }: { perfil: DatosPerfil; tiendas: Tienda[] }) {
  const total = perfil.porTienda.reduce((s, t) => s + t.puntosBrutos, 0)
  return (
    <section aria-label="Puntos por tienda" className="bg-surface-container-low p-space-md flex flex-col gap-space-md">
      <div className="flex items-end justify-between">
        <div>
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Rendimiento por tienda</span>
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Puntos por tienda</h2>
        </div>
        <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline datos">Total: {total} pts</span>
      </div>
      <ul className="flex flex-col gap-space-md">
        {perfil.porTienda.map((pt) => {
          const t = tiendas.find((x) => x.id === pt.tiendaId)
          const h = heraldica(t?.regla)
          return (
            <li key={pt.tiendaId} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <Link to={`/tiendas/${pt.tiendaId}`} className="flex items-center gap-2 font-title-md text-title-md text-on-surface hover:underline min-w-0">
                  <LogoTienda regla={t?.regla} className="h-5 w-5" /> <span className="truncate">{pt.tienda}</span>
                </Link>
                <span className="font-title-md text-title-md text-on-surface whitespace-nowrap datos">
                  {pt.puntosBrutos} pts <span className="font-body-sm text-body-sm text-outline">({pt.porcentaje ?? 0}%)</span>
                </span>
              </div>
              <div className="w-full bg-surface-container h-2 overflow-hidden">
                <div className={`h-full ${h.barra}`} style={{ width: `${pt.porcentaje ?? 0}%` }} />
              </div>
            </li>
          )
        })}
      </ul>
      <p className="font-body-sm text-body-sm text-outline flex items-start gap-2">
        <Icono nombre="info" className="text-[14px] mt-0.5" />
        Las barras usan los puntos de cada fecha del Entretienda, sin descartes.
      </p>
    </section>
  )
}

// ---------------------------------------------------------------- historial

function Historial({ historial, tiendas }: { historial: EventoJugado[]; tiendas: Tienda[] }) {
  const brutos = historial.reduce((s, h) => s + h.puntos, 0)
  const descartados = historial.filter((h) => h.descartadaGeneral).reduce((s, h) => s + h.puntos, 0)

  return (
    <section aria-label="Historial de eventos" className="bg-surface-container-low p-space-md flex flex-col gap-space-md">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Registro de eventos</span>
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Historial de eventos</h2>
        </div>
        <span className="px-2 py-1 bg-surface-container font-label-sm text-label-sm uppercase tracking-widest text-secondary">
          {historial.length} {historial.length === 1 ? 'evento jugado' : 'eventos jugados'}
        </span>
      </div>

      {historial.length === 0 ? (
        <Vacio titulo="Todavía no jugó ningún evento" />
      ) : (
        <ul className="flex flex-col">
          {historial.map((h) => {
            const t = tiendas.find((x) => x.id === h.tiendaId)
            return (
              <li key={h.eventoId}>
                <Link to={`/eventos/${h.eventoId}`}
                  className={`grid grid-cols-[1fr_auto] md:grid-cols-[7rem_1fr_6rem_5rem_7rem] items-center gap-x-space-sm gap-y-0.5 px-2 py-2.5 border-b border-surface-container hover:bg-surface-container transition-colors ${
                    h.descartadaGeneral ? 'opacity-60' : ''
                  }`}>
                  <span className={`font-title-md text-title-md text-on-surface ${h.descartadaGeneral ? 'line-through' : ''}`}>{h.nombre}</span>
                  <span className={`md:order-last justify-self-end font-label-sm text-label-sm uppercase tracking-widest px-2 py-0.5 ${
                    h.estado === 'EN_CURSO' ? '' : h.descartadaGeneral ? 'bg-surface-container text-outline' : 'text-antigua-claro'
                  }`}>
                    {h.estado === 'EN_CURSO' ? <EstadoEvento estado="EN_CURSO" /> : h.descartadaGeneral ? 'Descartado' : 'Válido'}
                  </span>
                  <span className={`flex items-center gap-1.5 font-body-md text-body-md text-on-surface-variant ${h.descartadaGeneral ? 'line-through' : ''}`}>
                    <span className={`w-2 h-2 rounded-full ${heraldica(t?.regla).punto}`} /> {h.tienda}
                    <span className="md:hidden text-outline"> · {h.posicion}° · {textoRecord(h.record)}</span>
                  </span>
                  <span className="hidden md:inline font-body-md text-body-md text-on-surface-variant datos">
                    {h.posicion}° · {textoRecord(h.record)}
                  </span>
                  <span className={`justify-self-end font-title-md text-title-md text-secondary datos ${h.descartadaGeneral ? 'line-through text-outline' : ''}`}>
                    {h.puntos} pts
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}

      <p className="font-body-sm text-body-sm text-outline text-right datos">
        Puntos brutos: {brutos} · Descartados en la general: <span className="text-primary">−{descartados}</span>
      </p>
    </section>
  )
}

// ------------------------------------------------------------ enfrentamientos

const RESULTADO: Record<ResultadoPartido, { texto: string; clase: string }> = {
  VICTORIA: { texto: 'Victoria', clase: 'bg-antigua/15 text-antigua-claro' },
  DERROTA: { texto: 'Derrota', clase: 'bg-error-container/40 text-error' },
  EMPATE: { texto: 'Empate', clase: 'bg-surface-container-high text-on-surface-variant' },
  BYE: { texto: 'Bye', clase: 'bg-surface-container-high text-outline' },
  EN_JUEGO: { texto: 'En juego', clase: 'bg-primary-container/15 text-primary-container' },
}

const VISIBLES = 10

function Enfrentamientos({ perfil, tiendas }: { perfil: DatosPerfil; tiendas: Tienda[] }) {
  const [tienda, setTienda] = useState<string | undefined>()
  const [evento, setEvento] = useState<string | undefined>()
  const [resultado, setResultado] = useState<string | undefined>()
  const [todos, setTodos] = useState(false)
  const partidos = usePartidos(perfil.id, { tienda: tienda ? Number(tienda) : undefined, evento: evento ? Number(evento) : undefined })
  const eventosFiltrables = perfil.historial.filter((h) => !tienda || h.tiendaId === Number(tienda))
  // El back filtra por tienda y evento; el resultado se filtra acá
  const lista = (partidos.data ?? []).filter((p) => !resultado || p.resultado === resultado)
  const visibles = todos ? lista : lista.slice(0, VISIBLES)

  return (
    <section aria-label="Enfrentamientos" className="bg-surface-container-low p-space-md flex flex-col gap-space-md">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-sm">
        <div>
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Partido por partido</span>
          <h2 className="font-headline-sm text-headline-sm md:font-headline-md md:text-headline-md text-on-surface">Enfrentamientos</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-space-xs md:w-[40rem]">
          <Selector etiqueta="Tienda" valor={tienda}
            elegir={(v) => { setTienda(v); setEvento(undefined) }}
            opciones={[{ valor: undefined, texto: 'Todas' }, ...tiendas.map((t) => ({
              valor: String(t.id), texto: t.nombre, icono: <LogoTienda regla={t.regla} className="h-5 w-5" />,
            }))]} />
          <Selector etiqueta="Evento" valor={evento} elegir={setEvento}
            opciones={[{ valor: undefined, texto: 'Todos' }, ...eventosFiltrables.map((h) => ({
              valor: String(h.eventoId), texto: `${h.nombre} · ${h.tienda}`,
            }))]} />
          <div className="col-span-2 md:col-span-1">
            <Selector etiqueta="Resultado" valor={resultado} elegir={setResultado}
              opciones={[{ valor: undefined, texto: 'Todos' }, ...(Object.keys(RESULTADO) as ResultadoPartido[]).map((r) => ({
                valor: r, texto: RESULTADO[r].texto,
              }))]} />
          </div>
        </div>
      </div>

      {partidos.isPending ? (
        <Cargando texto="Cargando los partidos…" />
      ) : partidos.isError ? (
        <MensajeError error={partidos.error} reintentar={() => void partidos.refetch()} />
      ) : lista.length === 0 ? (
        <Vacio titulo="No hay partidos con esos filtros" />
      ) : (
        <>
          <ul className="grid grid-cols-1 md:grid-cols-2 gap-space-xs md:gap-space-sm">
            {visibles.map((p) => (
              <li key={`${p.eventoId}-${p.ronda}`}>
                <TarjetaPartido partido={p} jugadorId={perfil.id} tienda={tiendas.find((t) => t.id === p.tiendaId)} />
              </li>
            ))}
          </ul>
          {lista.length > VISIBLES && (
            <button type="button" onClick={() => setTodos((t) => !t)}
              className="self-center px-4 py-2 bg-surface-container hover:bg-surface-container-high font-label-md text-label-md uppercase tracking-wider text-on-surface transition-colors">
              {todos ? 'Ver menos' : `Ver los ${lista.length} partidos`}
            </button>
          )}
        </>
      )}
    </section>
  )
}

function TarjetaPartido({ partido: p, jugadorId, tienda }: { partido: PartidoJugador; jugadorId: number; tienda: Tienda | undefined }) {
  const r = RESULTADO[p.resultado]
  return (
    <article className="flex items-center justify-between gap-space-sm bg-surface-container p-space-sm">
      <div className="flex items-center gap-space-sm min-w-0">
        <span className="relative w-10 h-10 shrink-0 bg-surface-container-high flex items-center justify-center font-serif text-title-md text-secondary">
          {p.rival ? inicial(p.rival.nombre) : '—'}
          <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full ring-2 ring-surface-container ${heraldica(tienda?.regla).punto}`} />
        </span>
        <div className="flex flex-col min-w-0">
          {p.rival ? (
            <Link to={`/jugadores/${jugadorId}/vs/${p.rival.id}`} title={`Cara a cara con ${p.rival.nombre}`}
              className="font-title-md text-title-md text-on-surface truncate hover:text-primary transition-colors">
              {p.rival.nombre}
            </Link>
          ) : (
            <span className="font-title-md text-title-md text-outline">Bye</span>
          )}
          <Link to={`/eventos/${p.eventoId}`} className="font-label-sm text-label-sm uppercase tracking-widest text-outline hover:text-on-surface truncate">
            {p.nombre} · {p.tienda} · {nombreRonda(p.etiquetaRonda)}{p.mesa ? ` · Mesa ${p.mesa}` : ''}
          </Link>
        </div>
      </div>
      <span className={`shrink-0 px-2 py-1 font-label-sm text-label-sm uppercase tracking-widest ${r.clase}`}>{r.texto}</span>
    </article>
  )
}
