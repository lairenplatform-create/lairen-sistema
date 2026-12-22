// /tiendas/:id: sus próximos eventos, sus ligas y los torneos que ya se jugaron; al costado, cómo llegar, horarios,
// presentación y contacto.

import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useEvento, useEventos, useLigasDeTienda, useMisInscripciones, useSeguirTienda, useTienda, useTiendasSeguidas } from '../api/consultas'
import type { Evento, TiendaDetalle } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { FilaEvento } from '../componentes/FilaEvento'
import { SobreLaTienda } from '../componentes/SobreLaTienda'
import { TextoFecha } from '../componentes/TarjetaLiga'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { Arcos } from '../ui/Arcos'
import { BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError } from '../ui/Estados'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { ArcoTienda } from '../ui/LogoTienda'
import { lugarDe, urlLogo } from '../ui/tiendas'
import { Volver } from '../ui/Volver'
import { NoEncontrada } from './Errores'

const ANTERIORES_A_LA_VISTA = 3
const TITULO = 'font-headline-md text-[28px] leading-8 font-semibold text-on-surface'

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

  return (
    <div className="contenedor py-space-xl flex flex-col gap-space-xl">
      <header className="flex flex-col gap-6.5">
        <Volver to="/tiendas" />
        <div className="flex items-center gap-5 md:gap-9">
          <ArcoTienda grande regla={t.regla} subido={urlLogo(t)} />
          <div className="min-w-0 flex flex-col gap-2">
            <div className="flex items-center gap-2 md:gap-4">
              <h1 className="min-w-0 font-headline-lg text-[36px] md:text-[56px] leading-[1.05] font-semibold text-balance text-on-surface">{t.nombre}</h1>
              <Estrella tienda={t} />
            </div>
            <p className="font-body-lg text-body-lg text-on-surface-variant">{lugarDe(t)}</p>
            {t.diaJuego && <p className="font-body-lg text-body-lg text-on-surface-variant">Juega: {t.diaJuego}</p>}
          </div>
        </div>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,366px)] items-start gap-9 lg:gap-14">
        <div className="min-w-0 flex flex-col gap-9">
          {eventos.isPending ? <Cargando /> : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
            : <Proximos eventos={todos.filter((e) => e.estado !== 'TERMINADA').reverse()} />}
          <Ligas tiendaId={t.id} />
          <Anteriores eventos={todos.filter((e) => e.estado === 'TERMINADA')} />
        </div>
        <SobreLaTienda tienda={t} />
      </div>
    </div>
  )
}

/** Seguir la tienda: lo suyo aparece primero en Inicio, Eventos, Ligas y Tiendas. Sin sesión manda a entrar. */
function Estrella({ tienda: t }: { tienda: TiendaDetalle }) {
  const rol = useSesion()?.rol
  const siguiendo = useTiendasSeguidas().sigo(t.id)
  const seguir = useSeguirTienda(t.id)
  const clase = 'flex-none grid place-items-center w-12 h-12 text-primary hover:bg-surface-container-high transition-colors disabled:opacity-50'
  if (!rol) return <Link to="/entrar" state={{ volverA: `/tiendas/${t.id}` }} aria-label={`Seguir a ${t.nombre}`} title="Seguir tienda" className={clase}><Icono nombre="star" className="text-[32px]" /></Link>
  if (rol !== 'JUGADOR') return null
  return (
    <>
      <button type="button" aria-label={`Seguir a ${t.nombre}`} aria-pressed={siguiendo} title={siguiendo ? 'Dejar de seguir' : 'Seguir tienda'}
        disabled={seguir.isPending} onClick={() => seguir.mutate(!siguiendo)} className={clase}>
        <Icono nombre="star" relleno={siguiendo} className="text-[32px]" />
      </button>
      {seguir.isError && <span role="alert" className="font-body-sm text-body-sm text-error">No se pudo guardar. Probá de nuevo.</span>}
    </>
  )
}

function Proximos({ eventos }: { eventos: Evento[] }) {
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const mias = useMisInscripciones({ enabled: esJugador }).data ?? []
  return (
    <section aria-label="Próximos eventos" className="flex flex-col gap-4">
      <h2 className={TITULO}>Próximos eventos</h2>
      {eventos.length === 0 ? <p className="text-[15px] text-on-surface-variant">No tiene eventos cargados por ahora.</p> : (
        <ul className="flex flex-col gap-1">
          {eventos.map((e) => <li key={e.id}><FilaEvento evento={e} mia={mias.find((m) => m.evento.id === e.id)} donde={e.estado === 'EN_CURSO' ? 'Se juega ahora' : undefined} /></li>)}
        </ul>
      )}
    </section>
  )
}

function Ligas({ tiendaId }: { tiendaId: number }) {
  const ligas = useLigasDeTienda(tiendaId).data
  if (!ligas?.length) return null
  return (
    <section aria-label="Ligas" className="flex flex-col gap-4">
      <h2 className={TITULO}>Sus ligas</h2>
      <ul className="flex flex-col gap-1">
        {ligas.map((l) => (
          <li key={l.id}>
            <Link to={`/ligas/${l.id}`} className={`flex items-center gap-4 p-4.5 transition-colors ${filaClara(false)}`}>
              <span className="flex-1 min-w-0 flex flex-col gap-2">
                <span className="font-headline-sm text-[23px] leading-7">{l.nombre}</span>
                <Arcos liga={l} />
                <TextoFecha liga={l} />
              </span>
              <Icono nombre="chevron_right" className="text-outline" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Anteriores({ eventos }: { eventos: Evento[] }) {
  const [cuantos, setCuantos] = useState(ANTERIORES_A_LA_VISTA)
  if (!eventos.length) return null
  return (
    <section aria-label="Anteriores" className="flex flex-col gap-4">
      <h2 className={TITULO}>Anteriores</h2>
      <ul className="flex flex-col gap-1">
        {eventos.slice(0, cuantos).map((e) => <li key={e.id}><Anterior evento={e} /></li>)}
      </ul>
      {eventos.length > cuantos && <button type="button" onClick={() => setCuantos(cuantos + 5)} className={`${BOTON_SECUNDARIO} self-start`}>Ver más</button>}
    </section>
  )
}

function Anterior({ evento: e }: { evento: Evento }) {
  const { data } = useEvento(e.id)
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  return (
    <Link to={`/eventos/${e.id}`} className={`flex items-center justify-between gap-3.5 min-h-17 px-4.5 py-2.5 transition-colors ${filaClara(false)}`}>
      <span className="min-w-0">
        <span className="block font-headline-sm text-headline-sm">{e.nombre}</span>
        <span className="block font-body-sm text-body-sm text-on-surface-variant">{[m?.largo, data && `${data.standing.length} jugadores`].filter(Boolean).join(', ')}</span>
      </span>
      {data?.standing[0] && (
        <span className="flex-none flex items-center gap-2 text-[15px] font-bold text-primary"><Icono nombre="crown" relleno className="text-[18px]" />{data.standing[0].jugador.nombre}</span>
      )}
    </Link>
  )
}
