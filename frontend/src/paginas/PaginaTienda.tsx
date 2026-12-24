// /tiendas/:id: sus próximos eventos, sus ligas y lo que ya se jugó; al costado, cómo llegar, horarios, presentación y redes.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useEntretiendas, useEvento, useEventos, useLigasDeTienda, useMiCuenta, useMisInscripciones, useResumenGeneral, useResumenLiga, useSeguirTienda, useTablaLiga, useTienda, useTiendasSeguidas } from '../api/consultas'
import type { Evento, Liga, TiendaDetalle } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { FilaEvento } from '../componentes/FilaEvento'
import { FilaPlegable } from '../componentes/FilaPlegable'
import { SobreLaTienda } from '../componentes/SobreLaTienda'
import { TextoFecha } from '../componentes/TarjetaLiga'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { enFila, puntos } from '../torneo/liga'
import { Arcos } from '../ui/Arcos'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError } from '../ui/Estados'
import { Chip } from '../ui/filtros'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { ArcoTienda } from '../ui/LogoTienda'
import { cuandoJuega, dondeQueda, urlLogo } from '../ui/tiendas'
import { Volver } from '../ui/Volver'
import { NoEncontrada } from './Errores'

const ANTERIORES_A_LA_VISTA = 3
const TITULO = 'font-headline-md text-[22px] md:text-[28px] leading-8 font-semibold text-on-surface'

export function PaginaTienda() {
  const id = useIdParam('tiendaId')
  const tienda = useTienda(id)
  if (id === undefined) return <NoEncontrada />
  if (tienda.isPending) return <Cargando />
  if (tienda.error instanceof ApiError && tienda.error.status === 404) return <NoEncontrada />
  if (tienda.isError) return <MensajeError error={tienda.error} reintentar={() => void tienda.refetch()} />
  return <Tienda tienda={tienda.data} />
}

function Tienda({ tienda: t }: { tienda: TiendaDetalle }) {
  useTitulo(t.nombre)
  const eventos = useEventos({ tienda: t.id })
  const todos = eventos.data ?? []
  const ligas = useLigasDeTienda(t.id).data ?? []
  const sigo = useTiendasSeguidas().sigo(t.id)
  const horas = new Set(t.horarios.map((h) => h.desde.slice(0, 5)))

  return (
    <div className="contenedor pt-5 pb-8 md:py-10 flex flex-col gap-8 md:gap-9">
      <header className="flex flex-col gap-4 md:gap-6.5">
        <Volver to="/tiendas" />
        <div className="grid grid-cols-[auto_1fr] items-center gap-x-4.5 md:gap-x-9 gap-y-4.5 md:gap-y-2">
          <ArcoTienda grande sigo={sigo} regla={t.regla} subido={urlLogo(t)} />
          <div className="contents md:flex md:flex-col md:items-start md:gap-2">
            <div className="min-w-0 flex flex-col gap-1 md:gap-2">
            <h1 className="font-headline-lg text-[32px] md:text-[56px] leading-[1.05] font-semibold text-balance text-on-surface">{t.nombre}</h1>
            <p className="text-[15px] md:text-[17px] leading-[22px] md:leading-[26px] text-on-surface-variant">
              {dondeQueda(t)}
              {t.diaJuego && <span className="block">{cuandoJuega(t.diaJuego)}{horas.size === 1 && `, ${[...horas][0]}`}</span>}
            </p>
            </div>
            <Seguir tienda={t} />
          </div>
        </div>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,366px)] items-start gap-8 lg:gap-14">
        <div className="min-w-0 flex flex-col gap-8 md:gap-9">
          {eventos.isPending ? <Cargando /> : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
            : <Proximos eventos={todos.filter((e) => e.estado !== 'TERMINADA').reverse()} />}
          <Ligas tiendaId={t.id} ligas={ligas.filter((l) => !l.cerrada)} />
          <Anteriores torneos={todos.filter((e) => e.estado === 'TERMINADA')} ligas={ligas.filter((l) => l.cerrada)} />
        </div>
        <SobreLaTienda tienda={t} />
      </div>
    </div>
  )
}

/** Seguir la tienda: lo suyo aparece primero en Inicio, Eventos, Ligas y Tiendas. Sin sesión manda a entrar. */
function Seguir({ tienda: t }: { tienda: TiendaDetalle }) {
  const rol = useSesion()?.rol
  const siguiendo = useTiendasSeguidas().sigo(t.id)
  const seguir = useSeguirTienda(t.id)
  const clase = `${siguiendo ? BOTON_SECUNDARIO : BOTON_PRINCIPAL} col-span-2 md:mt-2`
  if (!rol) return <Link to="/entrar" state={{ volverA: `/tiendas/${t.id}` }} className={clase}><Icono nombre="star" className="text-[18px]" /> Seguir tienda</Link>
  if (rol !== 'JUGADOR') return null
  return (
    <>
      <button type="button" aria-pressed={siguiendo} disabled={seguir.isPending} onClick={() => seguir.mutate(!siguiendo)} className={clase}>
        <Icono nombre="star" relleno={siguiendo} className="text-[18px]" /> {siguiendo ? 'Siguiendo' : 'Seguir tienda'}
      </button>
      {seguir.isError && <span role="alert" className="font-body-sm text-body-sm text-error">No se pudo guardar. Probá de nuevo.</span>}
    </>
  )
}

function Proximos({ eventos }: { eventos: Evento[] }) {
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const mias = useMisInscripciones({ enabled: esJugador }).data ?? []
  return (
    <section aria-label="Próximos eventos" className="flex flex-col gap-3 md:gap-4">
      <h2 className={TITULO}>Próximos eventos</h2>
      {eventos.length === 0 ? <p className="text-[15px] text-on-surface-variant">No tiene eventos cargados por ahora.</p> : (
        <ul className="flex flex-col gap-1">
          {eventos.map((e) => <li key={e.id}><FilaEvento evento={e} mia={mias.find((m) => m.evento.id === e.id)} donde={e.estado === 'EN_CURSO' ? 'Se juega ahora' : undefined} /></li>)}
        </ul>
      )}
    </section>
  )
}

/** Las que se están jugando; si sus fechas suman para el Entretienda, también va. */
function Ligas({ tiendaId, ligas }: { tiendaId: number; ligas: Liga[] }) {
  const participa = !!useEntretiendas().data?.[0]?.ligas.some((l) => l.tiendaId === tiendaId) // la general es la del último
  const general = useResumenGeneral({ enabled: participa }).data
  const suma = general?.entretienda?.ligas.some((l) => l.tiendaId === tiendaId) ? general : undefined
  if (!ligas.length && !suma) return null
  const otras = [...new Set(suma?.entretienda?.ligas.filter((l) => l.tiendaId !== tiendaId).map((l) => l.tienda))]
  return (
    <section aria-label="Ligas" className="flex flex-col gap-3 md:gap-4">
      <h2 className={TITULO}>Sus ligas</h2>
      <ul className="flex flex-col gap-1">
        {ligas.map((l) => <li key={l.id}><EnJuego liga={l} /></li>)}
        {suma && (
          <li>
            <FilaLiga to="/entretienda" nombre={suma.entretienda!.nombre} filas={suma.filas.map((f) => ({ id: f.jugador.id, nombre: f.jugador.nombre, posicion: f.posicion }))}>
              {otras.length > 0 && <span className="font-body-sm text-body-sm text-on-surface-variant">Con {enFila(otras)}</span>}
            </FilaLiga>
          </li>
        )}
      </ul>
    </section>
  )
}

function EnJuego({ liga }: { liga: Liga }) {
  const filas = useResumenLiga(liga.id).data?.filas ?? []
  return (
    <FilaLiga to={`/ligas/${liga.id}`} nombre={liga.nombre} filas={filas.map((f) => ({ id: f.jugadorId, nombre: f.nombre, posicion: f.posicion }))}>
      <Arcos liga={liga} />
      <TextoFecha liga={liga} />
    </FilaLiga>
  )
}

function FilaLiga({ to, nombre, filas, children }: { to: string; nombre: string; filas: { id: number; nombre: string; posicion: number }[]; children: ReactNode }) {
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  const mia = filas.find((f) => f.id === miId)
  return (
    <Link to={to} className={`flex items-center justify-between gap-4 p-3.5 md:p-4.5 transition-colors ${filaClara(!!mia)}`}>
      <span className="min-w-0 flex flex-col gap-2">
        <span className="font-headline-sm text-xl md:text-[23px] leading-7">{nombre}</span>
        {children}
      </span>
      {filas[0] && (
        <span className="flex-none text-right font-body-sm text-body-sm text-on-surface-variant">
          {mia ? 'Vas' : 'Primero'}
          <span className="block font-headline-sm text-[22px] md:text-2xl leading-7 font-semibold text-primary lining-nums">{mia ? `${mia.posicion}.º` : filas[0].nombre}</span>
        </span>
      )}
    </Link>
  )
}

function Anteriores({ torneos, ligas }: { torneos: Evento[]; ligas: Liga[] }) {
  const [que, setQue] = useState<'torneos' | 'ligas'>('torneos')
  const [todos, setTodos] = useState(false)
  if (!torneos.length && !ligas.length) return null
  const elegir = (x: typeof que) => () => { setQue(x); setTodos(false) }
  const hay = que === 'torneos' ? torneos.length : ligas.length
  const hasta = todos ? hay : ANTERIORES_A_LA_VISTA
  return (
    <section aria-label="Anteriores" className="flex flex-col gap-3 md:gap-4">
      <h2 className={TITULO}>Anteriores</h2>
      <div role="group" aria-label="Qué ver de lo anterior" className="flex gap-1.5">
        <Chip activo={que === 'torneos'} elegir={elegir('torneos')}>Torneos</Chip><Chip activo={que === 'ligas'} elegir={elegir('ligas')}>Ligas</Chip>
      </div>
      {hay === 0 && <p className="text-[15px] text-on-surface-variant">{que === 'ligas' ? 'Todavía no terminó ninguna liga.' : 'Todavía no jugó ningún torneo.'}</p>}
      <ul className="flex flex-col gap-1">
        {que === 'torneos' ? torneos.slice(0, hasta).map((e) => <li key={e.id}><Torneo evento={e} /></li>)
          : ligas.slice(0, hasta).map((l) => <li key={l.id}><Terminada liga={l} /></li>)}
      </ul>
      {hay > hasta && <button type="button" onClick={() => setTodos(true)} className={BOTON_SECUNDARIO}>Ver más</button>}
    </section>
  )
}

const VER_TODO = 'inline-flex items-center min-h-11 text-primary underline hover:text-primary-fixed'

const cuando = (inicio: string | null | undefined) => {
  const m = inicio ? momentoArgentina(inicio) : null
  return m && `${m.numero} ${m.mes} ${m.anio}`
}

// shortcut: pide el detalle de cada torneo a la vista (3 al abrir), mandar ganador y jugadores en la lista si se hace lento
function Torneo({ evento: e }: { evento: Evento }) {
  const standing = useEvento(e.id).data?.standing
  return (
    <FilaPlegable titulo={e.nombre} detalle={[cuando(e.inicio), standing && `${standing.length} jugadores`].filter(Boolean).join(', ')}
      gano={standing?.[0]?.jugador.nombre} primeros={(standing ?? []).slice(0, 4).map((f) => ({ posicion: f.posicion, nombre: f.jugador.nombre }))}>
      <Link to={`/eventos/${e.id}`} className={VER_TODO}>Ver el evento</Link>
    </FilaPlegable>
  )
}

function Terminada({ liga }: { liga: Liga }) {
  const finales = useTablaLiga(liga.id).data?.finales
  return (
    <FilaPlegable titulo={liga.nombre} detalle={[cuando(liga.fechas.at(-1)?.inicio), finales && `${finales.length} jugadores`].filter(Boolean).join(', ')}
      gano={finales?.[0]?.nombre} primeros={(finales ?? []).slice(0, 4).map((f) => ({ posicion: f.posicion, nombre: f.nombre, dato: puntos(f.total) }))}>
      <Link to={`/ligas/${liga.id}`} className={VER_TODO}>Ver la liga</Link>
    </FilaPlegable>
  )
}
