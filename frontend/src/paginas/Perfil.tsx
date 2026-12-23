// Perfil del jugador: a la izquierda su ficha (clasificaciones, ganadas y perdidas, torneos ganados) y a la derecha
// los resultados de cada evento, sus rivales y los números. Sin foto: el back no la tiene.

import { useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { ApiError } from '../api/cliente'
import { useCaraACara, useMiCuenta, usePartidos, usePerfil, useTiendasActivas } from '../api/consultas'
import type { EventoJugado, PartidoJugador, Perfil as DatosPerfil, ResultadoPartido, TiendaDetalle as Tienda } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { nombreRonda } from '../torneo/evento'
import { rivalidadesDe, type Rivalidad } from '../torneo/rivales'
import { BOTON_CHICO, BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { EstadoEvento } from '../ui/EstadoEvento'
import { Pestanas } from '../ui/filtros'
import { diaCorto, inicial, porcentaje } from '../ui/formato'
import { IconoBiberon } from '../ui/IconoBiberon'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { Selector } from '../ui/Selector'
import { heraldica, urlLogo } from '../ui/tiendas'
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

/** El perfil. En Usuario (/cuenta) es el mío: suma los avisos arriba, mis próximos eventos y la pestaña Mi cuenta. */
export function ContenidoPerfil({ perfil, mio }: { perfil: DatosPerfil; mio?: { avisos: ReactNode; eventos: ReactNode; cuenta: ReactNode } }) {
  const { data: tiendas = [] } = useTiendasActivas()
  const [ver, setVer] = useState<'resultados' | 'rivales' | 'numeros' | 'cuenta'>('resultados')
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  return (
    <div className="contenedor py-space-xl grid grid-cols-1 lg:grid-cols-[340px_1fr] items-start gap-8 lg:gap-14">
      {mio && <div className="lg:col-span-2 flex flex-col gap-5 empty:hidden">{mio.avisos}</div>}
      <Ficha perfil={perfil} tiendas={tiendas} soyYo={!!mio || miId === perfil.id} linkCuenta={!mio} />
      <div className="min-w-0 flex flex-col gap-5">
        {mio?.eventos}
        {miId != null && miId !== perfil.id && <ContraVos miId={miId} rivalId={perfil.id} />}
        <Pestanas etiqueta="Qué ver del jugador" valor={ver} elegir={setVer} opciones={[
          { valor: 'resultados', texto: 'Resultados' }, { valor: 'rivales', texto: 'Rivales' }, { valor: 'numeros', texto: 'Números' },
          ...(mio ? [{ valor: 'cuenta' as const, texto: 'Mi cuenta' }] : [])]} />
        {ver === 'cuenta' ? mio?.cuenta : ver === 'resultados' ? <Resultados perfil={perfil} tiendas={tiendas} />
          : ver === 'rivales' ? <><Rivales jugadorId={perfil.id} /><Enfrentamientos perfil={perfil} tiendas={tiendas} /></>
            : <><Metricas perfil={perfil} /><PuntosPorTienda perfil={perfil} tiendas={tiendas} /></>}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ ficha

function Ficha({ perfil, tiendas, soyYo, linkCuenta }: { perfil: DatosPerfil; tiendas: Tienda[]; soyYo: boolean; linkCuenta: boolean }) {
  const fuerte = [...perfil.porTienda].sort((a, b) => b.puntosBrutos - a.puntosBrutos)[0]
  const tiendaFuerte = fuerte?.puntosBrutos ? tiendas.find((t) => t.id === fuerte.tiendaId) : undefined
  const ganados = perfil.historial.filter((h) => h.estado === 'TERMINADA' && h.posicion === 1)
  return (
    <aside aria-label="Ficha" className="flex flex-col gap-6 p-5 md:p-7 bg-gradient-to-b from-dorado-oscuro to-surface-container-low to-40%">
      <div className="flex lg:flex-col items-center lg:items-start gap-5">
        <span aria-hidden="true" className="flex-none grid place-items-center w-20 h-24 lg:w-30 lg:h-37 border-[1.5px] border-primary/60 rounded-t-full bg-[radial-gradient(80%_60%_at_50%_100%,#4a3813,#17130c)] font-headline-lg text-[44px] lg:text-[72px] font-semibold text-primary">
          {inicial(perfil.nombre)}
        </span>
        <div className="min-w-0">
          <h1 className="font-headline-lg text-[32px] lg:text-[44px] leading-[1.1] font-semibold text-balance text-on-surface">{perfil.nombre}</h1>
          {tiendaFuerte && <p className="text-on-surface-variant">Juega en <Link to={`/tiendas/${tiendaFuerte.id}`} className="hover:underline">{tiendaFuerte.nombre}</Link></p>}
          {perfil.posicionGeneral !== null && <p className="text-on-surface-variant">{perfil.posicionGeneral}.º en el Entretienda</p>}
        </div>
      </div>
      {soyYo && linkCuenta && <Link to="/cuenta" className={`${BOTON_CHICO} self-start`}>Mi cuenta</Link>}
      <div className="flex flex-col gap-3">
        <ul aria-label="Clasificaciones" className="flex flex-col gap-0.5">
          <Pase nombre="Nacional" motivos={perfil.pasesNacional} soyYo={soyYo} />
          <Pase nombre="Cónclave" motivos={perfil.pasesConclave} soyYo={soyYo} />
          {perfil.clasificatorioGratis && <Renglon activo><strong>Un Clasificatorio gratis</strong></Renglon>}
          {perfil.nacional && <Renglon activo><Link to={`/eventos/${perfil.nacional.eventoId}`} className="hover:underline"><strong>{perfil.nacional.evento}:</strong> {perfil.nacional.posicion}.º</Link></Renglon>}
        </ul>
        <Link to="/clasificados" className="self-start text-primary underline hover:text-primary-fixed">Ver clasificados</Link>
      </div>
      <Balance perfil={perfil} />
      <p className="flex items-center gap-4 border-t border-surface-container-highest pt-5 text-[15px] font-semibold">
        <span className="font-headline-md text-[40px] leading-none lining-nums">{perfil.historial.length}</span>{perfil.historial.length === 1 ? 'Torneo jugado' : 'Torneos jugados'}
      </p>
      {ganados.length > 0 && (
        <section aria-label="Torneos ganados" className="border-t border-surface-container-highest pt-5">
          <h2 className="pb-3 text-[15px] font-semibold">Torneos ganados</h2>
          <ul className="grid grid-cols-4 lg:grid-cols-3 gap-3">
            {ganados.map((h) => {
              const t = tiendas.find((x) => x.id === h.tiendaId)
              return (
                <li key={h.eventoId}>
                  <Link to={`/eventos/${h.eventoId}`} className="flex flex-col items-center gap-1.5 text-center font-body-sm text-body-sm leading-4 hover:underline">
                    <LogoTienda regla={t?.regla} subido={t && urlLogo(t)} className="h-12 w-12" />{h.nombre}
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}
    </aside>
  )
}

function Renglon({ activo, children }: { activo: boolean; children: ReactNode }) {
  return (
    <li className={`flex items-center gap-3.5 min-h-12 px-3.5 py-2 text-[15px] ${activo ? 'bg-dorado-oscuro text-primary-fixed' : 'bg-surface-container-low text-on-surface-variant'}`}>
      <span aria-hidden="true" className={`flex-none w-2.5 h-2.5 rounded-full ${activo ? 'bg-primary' : 'bg-outline/50'}`} /><span>{children}</span>
    </li>
  )
}

function Pase({ nombre, motivos, soyYo }: { nombre: string; motivos: string[]; soyYo: boolean }) {
  return (
    <Renglon activo={motivos.length > 0}>
      <strong className="text-on-surface">{nombre}:</strong> {motivos.length ? `Clasificado. ${motivos.join(' · ')}` : `Todavía no ${soyYo ? 'clasificaste' : 'clasificó'}.`}
    </Renglon>
  )
}

/** Partidas ganadas, perdidas y empatadas, con su porcentaje y la barra. */
function Balance({ perfil: { record: r } }: { perfil: DatosPerfil }) {
  const total = r.victorias + r.derrotas + r.empates
  const partes = [
    { texto: 'Ganadas', n: r.victorias, color: 'text-primary', barra: 'bg-primary' },
    { texto: 'Perdidas', n: r.derrotas, color: 'text-error', barra: 'bg-error-container' },
    { texto: 'Empatadas', n: r.empates, color: 'text-on-surface', barra: 'bg-outline' },
  ].map((p) => ({ ...p, pct: total ? Math.round((p.n * 100) / total) : 0 }))
  return (
    <div className="flex flex-col gap-4 border-t border-surface-container-highest pt-5">
      <dl className="grid grid-cols-3 gap-2">
        {partes.map((p) => (
          <div key={p.texto}>
            <dt className="font-body-sm text-body-sm text-on-surface-variant">{p.texto}</dt>
            <dd className={`font-headline-md text-[38px] leading-10 font-semibold lining-nums ${p.color}`}>{p.n}</dd>
            <dd className="text-[15px] font-semibold">{p.pct}%</dd>
          </div>
        ))}
      </dl>
      <span aria-hidden="true" className="flex gap-0.5 h-1.5 bg-surface-container-highest">{partes.map((p) => <span key={p.texto} className={p.barra} style={{ width: `${p.pct}%` }} />)}</span>
    </div>
  )
}

function ContraVos({ miId, rivalId }: { miId: number; rivalId: number }) {
  const { data } = useCaraACara(miId, rivalId)
  if (!data?.partidos.length) return null
  const cuantos = (r: ResultadoPartido) => data.partidos.filter((p) => p.resultado === r).length
  const [gane, perdi, empate] = [cuantos('VICTORIA'), cuantos('DERROTA'), cuantos('EMPATE')]
  return (
    <section aria-label="Contra vos" className="p-5 md:p-7 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
      <h2 className="font-headline-md text-[28px] leading-8 font-semibold">Contra vos</h2>
      <p className="py-1 font-headline-sm text-[22px] font-semibold text-primary">Le ganaste {gane} {gane === 1 ? 'vez' : 'veces'}, perdiste {perdi}, empataste {empate}</p>
      <Link to={`/jugadores/${miId}/vs/${rivalId}`} className="text-on-surface-variant underline hover:text-on-surface">Ver todas</Link>
    </section>
  )
}

// -------------------------------------------------------------- resultados

const RESULTADOS_A_LA_VISTA = 5

function Resultados({ perfil, tiendas }: { perfil: DatosPerfil; tiendas: Tienda[] }) {
  const { data: partidos = [] } = usePartidos(perfil.id)
  const [cuantos, setCuantos] = useState(RESULTADOS_A_LA_VISTA)
  const { historial } = perfil
  if (historial.length === 0) return <Vacio titulo="Todavía no jugó ningún evento" />
  return (
    <>
      <ul aria-label="Resultados" className="flex flex-col gap-1">
        {historial.slice(0, cuantos).map((h) => (
          <Resultado key={h.eventoId} evento={h} tienda={tiendas.find((t) => t.id === h.tiendaId)}
            partidos={partidos.filter((p) => p.eventoId === h.eventoId).sort((a, b) => a.ronda - b.ronda)} />
        ))}
      </ul>
      {historial.length > cuantos && <button type="button" onClick={() => setCuantos(historial.length)} className={`${BOTON_SECUNDARIO} self-start`}>Ver los {historial.length}</button>}
    </>
  )
}

function Resultado({ evento: h, tienda, partidos }: { evento: EventoJugado; tienda: Tienda | undefined; partidos: PartidoJugador[] }) {
  const [abierto, setAbierto] = useState(false)
  const gano = h.estado === 'TERMINADA' && h.posicion === 1
  return (
    <li className="bg-surface-container-low">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        className={`w-full flex items-center gap-4 min-h-17 px-4 md:px-5 py-2.5 text-left transition-colors ${filaClara(abierto)}`}>
        <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-11 w-11" />
        <span className="flex-1 min-w-0">
          <span className="block font-headline-sm text-headline-sm text-on-surface">{h.nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{[h.dia && diaCorto(h.dia), textoBalance(h.record)].filter(Boolean).join('. ')}</span>
        </span>
        <span className={`flex-none flex items-center gap-1.5 font-headline-sm text-2xl font-semibold lining-nums ${gano ? 'text-primary' : 'text-on-surface'}`}>
          {gano && <Icono nombre="crown" relleno className="text-[18px]" />}{h.estado === 'EN_CURSO' ? <EstadoEvento estado="EN_CURSO" /> : `${h.posicion}.º`}
        </span>
      </button>
      {abierto && (
        <div className="px-4 md:px-5 pb-3">
          <ul>
            {partidos.map((p) => {
              const r = RESULTADO[p.resultado]
              return (
                <li key={p.ronda} className="grid grid-cols-[84px_1fr_auto] items-center gap-2 min-h-11 border-t border-surface-container-highest text-[15px] first:border-t-0">
                  <span className="font-body-sm text-body-sm text-outline">{nombreRonda(p.etiquetaRonda)}</span>
                  {p.rival ? <Link to={`/jugadores/${p.rival.id}`} className="truncate hover:underline">{p.rival.nombre}</Link> : <span className="text-outline">Bye</span>}
                  <span className={`flex items-center gap-1.5 font-semibold ${r.clase}`}>{p.resultado === 'VICTORIA' && <Icono nombre="crown" relleno className="text-[18px]" />}{r.texto}</span>
                </li>
              )
            })}
          </ul>
          <Link to={`/eventos/${h.eventoId}`} className="inline-block pt-2 text-primary underline hover:text-primary-fixed">Ver el evento</Link>
        </div>
      )}
    </li>
  )
}

/** "3 ganadas, 1 perdida". */
function textoBalance(r: DatosPerfil['record']) {
  const parte = (n: number, uno: string) => (n ? `${n} ${uno}${n === 1 ? '' : 's'}` : null)
  return [parte(r.victorias, 'ganada'), parte(r.empates, 'empatada'), parte(r.derrotas, 'perdida')].filter(Boolean).join(', ')
}

// ------------------------------------------------------------------ métricas

function Metricas({ perfil }: { perfil: DatosPerfil }) {
  const asistencia = perfil.eventosDisputados ? Math.round((perfil.eventosJugados * 100) / perfil.eventosDisputados) : 0
  const r = perfil.record
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-1 md:gap-2">
      <Metrica titulo="Puntos en el Entretienda" valor={perfil.totalGeneral} pie={perfil.posicionGeneral ? `${perfil.posicionGeneral}.º en la tabla` : 'Fuera de la tabla'} />
      <Metrica titulo="Promedio de oponente"
        valor={porcentaje(perfil.promedioOponente)} pie="En los eventos que cuentan" />
      <Metrica titulo="Eventos jugados"
        valor={<>{perfil.eventosJugados}<span className="font-title-md text-title-md text-outline"> /{perfil.eventosDisputados}</span></>}
        pie={`${asistencia}% de asistencia`} />
      <Metrica titulo="% de victorias"
        valor={perfil.porcentajeVictorias === null ? '—' : `${perfil.porcentajeVictorias}%`}
        pie={`${r.victorias}V · ${r.derrotas}D · ${r.empates}E${r.byes ? ` · ${r.byes} bye` : ''}`} />
    </div>
  )
}

function Metrica({ titulo, valor, pie }: { titulo: string; valor: ReactNode; pie: string }) {
  return (
    <div className="p-4 md:p-5 bg-surface-container-low flex flex-col gap-1">
      <span className="font-body-sm text-body-sm text-on-surface-variant">{titulo}</span>
      <span className="font-headline-md text-[34px] leading-10 font-semibold text-on-surface lining-nums datos">{valor}</span>
      <span className="font-body-sm text-body-sm text-outline">{pie}</span>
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
      <TarjetaRival titulo="Su hijo" descripcion="Al que más veces le ganó" icono={<IconoBiberon />} color="text-secondary"
        jugadorId={jugadorId} rivalidad={r.hijo} detalle={(x) => `Le ganó ${x.victorias} ${x.victorias === 1 ? 'vez' : 'veces'}`} />
      <TarjetaRival titulo="Su papá" descripcion="Contra quien más perdió" icono={<Icono nombre="skull" relleno className="text-[22px]" />} color="text-error"
        jugadorId={jugadorId} rivalidad={r.bestiaNegra} detalle={(x) => `Perdió ${x.derrotas} ${x.derrotas === 1 ? 'vez' : 'veces'}`} />
      <TarjetaRival titulo="La fija" descripcion="Contra quien más jugó" icono={<Icono nombre="swords" relleno className="text-[22px]" />} color="text-primary"
        jugadorId={jugadorId} rivalidad={r.masFrecuente} detalle={(x) => `${x.partidos} ${x.partidos === 1 ? 'partido' : 'partidos'}`} />
    </section>
  )
}

function TarjetaRival({ titulo, descripcion, icono, color, jugadorId, rivalidad, detalle }: {
  titulo: string
  descripcion: string
  icono: ReactNode
  color: string
  jugadorId: number
  rivalidad: Rivalidad | null
  detalle: (r: Rivalidad) => string
}) {
  return (
    <article aria-label={titulo} className="bg-surface-container-low p-5 flex flex-col gap-space-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col">
          <span className={`font-headline-sm text-[22px] leading-7 font-semibold ${color}`}>{titulo}</span>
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
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Puntos por tienda</h2>
        </div>
        <span className="font-label-sm text-label-sm text-outline datos">Total: {total} pts</span>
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

// ------------------------------------------------------------ enfrentamientos

const RESULTADO: Record<ResultadoPartido, { texto: string; clase: string }> = {
  VICTORIA: { texto: 'Victoria', clase: 'text-primary' },
  DERROTA: { texto: 'Derrota', clase: 'text-error' },
  EMPATE: { texto: 'Empate', clase: 'text-on-surface-variant' },
  BYE: { texto: 'Bye', clase: 'text-outline' },
  EN_JUEGO: { texto: 'En juego', clase: 'text-on-surface' },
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
          <Link to={`/eventos/${p.eventoId}`} className="font-label-sm text-label-sm text-outline hover:text-on-surface truncate">
            {p.nombre} · {p.tienda} · {nombreRonda(p.etiquetaRonda)}{p.mesa ? ` · Mesa ${p.mesa}` : ''}
          </Link>
        </div>
      </div>
      <span className={`shrink-0 text-[15px] font-semibold ${r.clase}`}>{r.texto}</span>
    </article>
  )
}
