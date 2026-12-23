// Perfil del jugador: a la izquierda su ficha (clasificaciones, ganadas y perdidas, torneos ganados) y a la derecha
// los resultados de cada evento y sus rivales. Cada uno elige en Privacidad qué ven los demás.

import { useState, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { ApiError } from '../api/cliente'
import { useCaraACara, useMiCuenta, usePartidos, usePerfil, useTiendasActivas } from '../api/consultas'
import type { EventoJugado, PartidoJugador, Perfil as DatosPerfil, ResultadoPartido, TiendaDetalle as Tienda } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { nombreRonda } from '../torneo/evento'
import { rivalidadesDe } from '../torneo/rivales'
import { BOTON_CHICO, BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { EstadoEvento } from '../ui/EstadoEvento'
import { Pestanas } from '../ui/filtros'
import { diaCorto } from '../ui/formato'
import { ARCO, FotoPerfil } from '../ui/FotoPerfil'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'
import { EN_MI_CUENTA } from './cuenta/hojas'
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

/**
 * El perfil. En Usuario (/cuenta) es el mío: suma los avisos arriba, mis próximos eventos y la pestaña Mi cuenta.
 * Con una hoja abierta (Mis datos, Privacidad), va en lugar de las pestañas; en el celular, sola.
 */
export function ContenidoPerfil({ perfil, mio }: { perfil: DatosPerfil; mio?: { avisos: ReactNode; eventos: ReactNode; cuenta: ReactNode; hoja?: ReactNode } }) {
  const { data: tiendas = [] } = useTiendasActivas()
  const [ver, setVer] = useState<'resultados' | 'rivales' | 'cuenta'>(useLocation().hash === EN_MI_CUENTA && mio ? 'cuenta' : 'resultados')
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  const columnas = 'contenedor py-space-xl grid grid-cols-1 lg:grid-cols-[340px_1fr] items-start gap-8 lg:gap-14'
  if (mio?.hoja) {
    return (
      <div className={columnas}>
        <div className="hidden lg:block"><Ficha perfil={perfil} tiendas={tiendas} soyYo linkCuenta={false} /></div>
        {mio.hoja}
      </div>
    )
  }
  return (
    <div className={columnas}>
      {mio && <div className="lg:col-span-2 flex flex-col gap-5 empty:hidden">{mio.avisos}</div>}
      <Ficha perfil={perfil} tiendas={tiendas} soyYo={!!mio || miId === perfil.id} linkCuenta={!mio} />
      <div className="min-w-0 flex flex-col gap-5">
        {mio?.eventos}
        {miId != null && miId !== perfil.id && <ContraVos miId={miId} rivalId={perfil.id} />}
        <Pestanas etiqueta="Qué ver del jugador" valor={ver} elegir={setVer} opciones={[
          { valor: 'resultados', texto: 'Resultados' }, { valor: 'rivales', texto: 'Rivales' },
          ...(mio ? [{ valor: 'cuenta' as const, texto: 'Mi cuenta' }] : [])]} />
        {ver === 'cuenta' ? mio?.cuenta : ver === 'resultados' ? <Resultados perfil={perfil} tiendas={tiendas} />
          : <Rivales perfil={perfil} mio={!!mio || miId === perfil.id} />}
      </div>
    </div>
  )
}

// ------------------------------------------------------------------ ficha

function Ficha({ perfil, tiendas, soyYo, linkCuenta }: { perfil: DatosPerfil; tiendas: Tienda[]; soyYo: boolean; linkCuenta: boolean }) {
  const fuerte = [...perfil.porTienda].sort((a, b) => b.puntosBrutos - a.puntosBrutos)[0]
  // la que eligió en Mis datos o, si no eligió, en la que más puntos hizo
  const suTienda = tiendas.find((t) => t.id === (perfil.tiendaId ?? (fuerte?.puntosBrutos ? fuerte.tiendaId : undefined)))
  const ganados = perfil.historial.filter((h) => h.estado === 'TERMINADA' && h.posicion === 1)
  return (
    <aside aria-label="Ficha" className="flex flex-col gap-6 p-5 md:p-7 bg-gradient-to-b from-dorado-oscuro to-surface-container-low to-40%">
      <div className="flex lg:flex-col items-center lg:items-start gap-5">
        <FotoPerfil foto={perfil.foto} nombre={perfil.nombre} className={`w-20 h-24 lg:w-30 lg:h-37 text-[44px] lg:text-[72px] ${ARCO}`} />
        <div className="min-w-0">
          <h1 className="font-headline-lg text-[32px] lg:text-[44px] leading-[1.1] font-semibold text-balance text-on-surface">{perfil.nombre}</h1>
          {(perfil.provincia || suTienda) && (
            <p className="text-on-surface-variant">
              {perfil.provincia}{perfil.provincia && suTienda && ', '}
              {suTienda && <>{perfil.provincia ? 'juega' : 'Juega'} en <Link to={`/tiendas/${suTienda.id}`} className="hover:underline">{suTienda.nombre}</Link></>}
            </p>
          )}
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
      {perfil.verResultados && <Balance perfil={perfil} />}
      {perfil.verResultados && <p className="flex items-center gap-4 border-t border-surface-container-highest pt-5 text-[15px] font-semibold">
        <span className="font-headline-md text-[40px] leading-none lining-nums">{perfil.historial.length}</span>{perfil.historial.length === 1 ? 'Torneo jugado' : 'Torneos jugados'}
      </p>}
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

const RESULTADO: Record<ResultadoPartido, { texto: string; clase: string }> = {
  VICTORIA: { texto: 'Victoria', clase: 'text-primary' },
  DERROTA: { texto: 'Derrota', clase: 'text-error' },
  EMPATE: { texto: 'Empate', clase: 'text-on-surface-variant' },
  BYE: { texto: 'Bye', clase: 'text-outline' },
  EN_JUEGO: { texto: 'En juego', clase: 'text-on-surface' },
}

function Resultados({ perfil, tiendas }: { perfil: DatosPerfil; tiendas: Tienda[] }) {
  const { data: partidos = [] } = usePartidos(perfil.id)
  const [cuantos, setCuantos] = useState(RESULTADOS_A_LA_VISTA)
  const { historial } = perfil
  if (!perfil.verResultados) return <Vacio titulo="Eligió no mostrar sus resultados" />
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
function textoBalance(r: Pick<DatosPerfil['record'], 'victorias' | 'empates' | 'derrotas'>) {
  const parte = (n: number, uno: string) => (n ? `${n} ${uno}${n === 1 ? '' : 's'}` : null)
  return [parte(r.victorias, 'ganada'), parte(r.empates, 'empatada'), parte(r.derrotas, 'perdida')].filter(Boolean).join(', ')
}

// ---------------------------------------------------------------- rivales

/** Cómo le fue contra cada uno: ganadas, empatadas y perdidas. */
function Rivales({ perfil, mio }: { perfil: DatosPerfil; mio: boolean }) {
  const partidos = usePartidos(perfil.id)
  if (!perfil.verRivales) return <Vacio titulo="Eligió no mostrar sus rivales" />
  if (partidos.isPending) return <Cargando texto="Cargando los rivales…" />
  if (partidos.isError) return <MensajeError error={partidos.error} reintentar={() => void partidos.refetch()} />
  const rivales = rivalidadesDe(partidos.data)
  if (rivales.length === 0) return <Vacio titulo="Todavía no jugó contra nadie" />
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-on-surface-variant">{mio ? 'Tus' : 'Sus'} partidas contra cada uno: ganadas, empatadas y perdidas.</p>
      <ul aria-label="Rivales" className="lg:columns-2 lg:gap-10">
        {rivales.map((r) => {
          const ancho = (n: number) => ({ width: `${(n * 100) / r.partidos}%` })
          return (
            <li key={r.rival.id} className="break-inside-avoid border-b border-surface-container-highest">
              <Link to={`/jugadores/${perfil.id}/vs/${r.rival.id}`} className="group flex flex-col gap-2 py-3.5">
                <span className="flex items-baseline justify-between gap-4 text-[15px] leading-5">
                  <strong className="font-semibold text-on-surface group-hover:underline">{r.rival.nombre}</strong>
                  <span className="text-sm text-right text-on-surface-variant">{textoBalance(r)}</span>
                </span>
                <span aria-hidden="true" className="flex gap-0.5 h-1.5">
                  {r.victorias > 0 && <span className="bg-primary" style={ancho(r.victorias)} />}
                  {r.empates > 0 && <span className="bg-outline" style={ancho(r.empates)} />}
                  {r.derrotas > 0 && <span className="bg-error-container" style={ancho(r.derrotas)} />}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
