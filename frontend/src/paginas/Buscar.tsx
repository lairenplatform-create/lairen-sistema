// Buscador de jugadores, tiendas y eventos (B28).
// Busca mientras se escribe (el texto queda en la URL: /buscar?q=...). Los jugadores los busca el back;
// las tiendas y los eventos se filtran acá, con las listas que ya usan el menú y la página Eventos.
// Sin texto muestra el top de la general.

import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useBuscarJugadores, useEventos, useTiendas, useTiendasActivas } from '../api/consultas'
import type { Evento, JugadorBusqueda, TiendaDetalle } from '../api/tipos'
import { useTitulo } from '../layout/useTitulo'
import { TIPOS_EVENTO } from '../torneo/evento'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { inicial, normalizar } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'
import { useDemorado } from '../ui/useDemorado'
import { TarjetaEvento } from './Eventos'

const EVENTOS_A_LA_VISTA = 9

/** Si están todas las palabras buscadas, en cualquier orden. */
function coincide(buscado: string, ...textos: (string | null)[]) {
  const donde = normalizar(textos.join(' '))
  return normalizar(buscado).split(/\s+/).every((palabra) => donde.includes(palabra))
}

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function Buscar() {
  useTitulo('Buscar')
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState(params.get('q') ?? '')
  const buscado = useDemorado(texto).trim()
  const busqueda = useBuscarJugadores(buscado)
  const todasLasTiendas = useTiendasActivas()
  const todosLosEventos = useEventos()
  const consultas = [busqueda, todasLasTiendas, todosLosEventos]
  const fallo = consultas.find((c) => c.isError)
  const entrada = useRef<HTMLInputElement>(null)

  // El texto buscado queda en la URL (se puede compartir y volver atrás)
  useEffect(() => {
    if ((params.get('q') ?? '') !== buscado) setParams(buscado ? { q: buscado } : {}, { replace: true })
  }, [buscado, params, setParams])

  useEffect(() => entrada.current?.focus(), [])

  const jugadores = busqueda.data ?? []
  const tiendas = buscado ? (todasLasTiendas.data ?? []).filter((t) => coincide(buscado, t.nombre, t.ciudad, t.provincia)) : []
  const eventos = buscado ? (todosLosEventos.data ?? []).filter((e) => coincide(buscado, e.nombre, e.tienda, TIPOS_EVENTO[e.tipo])) : []
  const resumen = [
    jugadores.length > 0 && cuantos(jugadores.length, 'jugador', 'jugadores'),
    tiendas.length > 0 && cuantos(tiendas.length, 'tienda', 'tiendas'),
    eventos.length > 0 && cuantos(eventos.length, 'evento', 'eventos'),
  ].filter(Boolean).join(' · ')

  return (
    <div className="flex flex-col w-full">
      <section className="w-full relative overflow-hidden bg-surface-container-lowest">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[36rem] h-96 bg-primary-container/10 blur-[120px] pointer-events-none rounded-full" />
        <div className="contenedor relative py-space-lg md:py-space-xl flex flex-col items-center text-center gap-space-sm">
          <span className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-surface-container-high font-label-sm text-label-sm uppercase tracking-widest text-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary" /> Jugadores, tiendas y eventos
          </span>
          <h1 className="hidden md:block font-display-hero text-display-hero text-on-surface">Buscador</h1>
          <p className="hidden md:block font-body-md text-body-md text-on-surface-variant max-w-xl">
            Buscá un jugador, una tienda o un evento, sin importar mayúsculas ni acentos.
          </p>

          <div className="w-full max-w-2xl md:mt-space-md bg-surface-container-low p-1.5">
            <label className="relative flex items-center gap-space-sm bg-surface-container-lowest px-space-md">
              <Icono nombre="search" className="text-primary-container text-[24px]" />
              <span className="sr-only">Jugador, tienda o evento</span>
              <input ref={entrada} type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setTexto('')}
                placeholder="Jugador, tienda o evento…"
                className="flex-1 min-w-0 bg-transparent py-3 md:py-4 font-headline-sm text-headline-sm md:font-headline-md md:text-headline-md text-on-surface placeholder:text-outline outline-none [&::-webkit-search-cancel-button]:hidden" />
              {texto && (
                <button type="button" onClick={() => { setTexto(''); entrada.current?.focus() }} aria-label="Borrar búsqueda"
                  className="flex items-center gap-2 text-outline hover:text-on-surface">
                  <span className="hidden md:inline px-2 py-0.5 bg-surface-container font-label-sm text-label-sm uppercase tracking-widest">Esc para borrar</span>
                  <Icono nombre="close" />
                </button>
              )}
            </label>
            <div className="flex items-center justify-between px-space-sm pt-1.5 pb-0.5 font-label-sm text-label-sm uppercase tracking-widest text-outline">
              <span className="flex items-center gap-1.5" role="status" aria-live="polite">
                <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
                {buscado
                  ? consultas.every((c) => c.isSuccess) && <><strong className="text-on-surface">{resumen || 'Nada'}</strong> para “{buscado}”</>
                  : 'Escribí un nombre'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="contenedor py-space-lg flex flex-col gap-space-sm" aria-label="Resultados">
        {fallo ? (
          <MensajeError error={fallo.error} reintentar={() => void fallo.refetch()} />
        ) : consultas.some((c) => c.isPending) ? (
          <Cargando texto="Buscando…" />
        ) : jugadores.length + tiendas.length + eventos.length === 0 ? (
          <Vacio titulo={buscado ? `Nada coincide con “${buscado}”` : 'Todavía no hay jugadores'}>
            {buscado && 'Probá con una parte del nombre.'}
          </Vacio>
        ) : (
          <>
            {tiendas.length > 0 && <Tiendas tiendas={tiendas} />}
            {jugadores.length > 0 && (
              <>
                <Subtitulo>{buscado ? 'Jugadores' : 'Top de la general'}</Subtitulo>
                <ul aria-label="Jugadores" className={`flex flex-col gap-space-xs transition-opacity ${busqueda.isFetching ? 'opacity-60' : ''}`}>
                  {jugadores.map((j) => <li key={j.id}><Resultado jugador={j} /></li>)}
                </ul>
              </>
            )}
            {eventos.length > 0 && <Eventos key={buscado} eventos={eventos} />}
          </>
        )}
      </section>

    </div>
  )
}

function Subtitulo({ children }: { children: string }) {
  return <h2 className="mt-space-sm font-label-sm text-label-sm uppercase tracking-widest text-outline">{children}</h2>
}

function Tiendas({ tiendas }: { tiendas: TiendaDetalle[] }) {
  return (
    <>
      <Subtitulo>Tiendas</Subtitulo>
      <ul aria-label="Tiendas" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-space-sm">
        {tiendas.map((t) => (
          <li key={t.id}>
            <Link to={`/tiendas/${t.id}`} className="flex items-center gap-space-sm p-space-md bg-surface-container-low hover:bg-surface-container transition-colors">
              <LogoTienda regla={t.regla} subido={urlLogo(t)} className="h-9 w-9" />
              <span className="flex flex-col min-w-0">
                <span className="font-title-md text-title-md text-on-surface truncate">{t.nombre}</span>
                <span className="font-body-sm text-body-sm text-on-surface-variant truncate">{[t.ciudad, t.provincia].filter(Boolean).join(', ')}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Del más reciente al más viejo; si son muchos, los primeros y un botón para ver el resto. */
function Eventos({ eventos }: { eventos: Evento[] }) {
  const { data: tiendas = [] } = useTiendas()
  const [todos, setTodos] = useState(false)
  return (
    <>
      <Subtitulo>Eventos</Subtitulo>
      <ul aria-label="Eventos" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-space-sm">
        {(todos ? eventos : eventos.slice(0, EVENTOS_A_LA_VISTA)).map((e) => (
          <li key={e.id}><TarjetaEvento evento={e} tienda={tiendas.find((t) => t.id === e.tiendaId)} /></li>
        ))}
      </ul>
      {!todos && eventos.length > EVENTOS_A_LA_VISTA && (
        <button type="button" onClick={() => setTodos(true)} className="self-center py-2 font-label-md text-label-md uppercase tracking-wider text-secondary hover:underline">
          Ver los {eventos.length} eventos
        </button>
      )}
    </>
  )
}

function Resultado({ jugador: j }: { jugador: JugadorBusqueda }) {
  const lider = j.posicionGeneral === 1
  return (
    <Link to={`/jugadores/${j.id}`}
      className={`group flex items-center justify-between gap-space-sm bg-surface-container-low hover:bg-surface-container p-space-sm md:p-space-md border-l-[3px] transition-colors ${
        lider ? 'border-secondary' : 'border-outline-variant'
      }`}>
      <div className="flex items-center gap-space-sm md:gap-space-md min-w-0">
        <span className="w-12 h-12 shrink-0 bg-surface-container-high flex flex-col items-center justify-center">
          {j.posicionGeneral !== null ? (
            <span className={`font-headline-sm text-headline-sm leading-none ${lider ? 'text-secondary' : 'text-on-surface-variant'}`}>#{j.posicionGeneral}</span>
          ) : (
            <span className="font-serif text-headline-sm text-outline">{inicial(j.nombre)}</span>
          )}
        </span>
        <span className="flex flex-col min-w-0">
          <span className="font-headline-sm text-headline-sm md:font-headline-md md:text-headline-md text-on-surface truncate group-hover:text-primary transition-colors">
            {j.nombre}
          </span>
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
            {lider ? 'Líder de la general' : j.posicionGeneral !== null ? `Puesto ${j.posicionGeneral} en la general` : 'Sin puntos todavía'}
          </span>
        </span>
      </div>
      <div className="flex items-center gap-space-md shrink-0">
        <span className="flex flex-col items-end datos">
          <span className={`font-headline-sm text-headline-sm md:font-headline-md md:text-headline-md ${lider ? 'text-secondary' : 'text-on-surface'}`}>
            {j.totalGeneral} <span className="font-label-sm text-label-sm text-outline uppercase">pts</span>
          </span>
          <span className="hidden md:inline font-label-sm text-label-sm uppercase tracking-widest text-outline">Puntos totales</span>
        </span>
        <span className="hidden md:flex items-center gap-2 px-3 py-2 bg-surface-container-high group-hover:bg-primary-container group-hover:text-on-primary font-label-sm text-label-sm uppercase tracking-wider text-on-surface transition-colors">
          Ver perfil <Icono nombre="arrow_forward" className="text-[16px]" />
        </span>
        <Icono nombre="chevron_right" className="md:hidden text-outline" />
      </div>
    </Link>
  )
}

