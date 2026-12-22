// Buscador de jugadores, tiendas y eventos (B28).
// Busca mientras se escribe (el texto queda en la URL: /buscar?q=...). Los jugadores los busca el back;
// las tiendas y los eventos se filtran acá, con las listas que ya usan el menú y la página Eventos.
// Sin texto muestra el top de la general.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useBuscarJugadores, useEventos, useTiendasActivas } from '../api/consultas'
import type { Evento, JugadorBusqueda, TiendaDetalle } from '../api/tipos'
import { useTitulo } from '../layout/useTitulo'
import { TIPOS_EVENTO } from '../torneo/evento'
import { BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { inicial, normalizar } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'
import { useDemorado } from '../ui/useDemorado'
import { FilaEvento } from '../componentes/FilaEvento'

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
    <div className="contenedor py-space-xl flex flex-col gap-5">
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">Buscar</h1>
      <div className="max-w-[820px] flex flex-col gap-2">
        <label className="flex items-center gap-3 px-4 bg-surface-container-low focus-within:outline-2 focus-within:outline-primary">
          <Icono nombre="search" className="text-outline" />
          <span className="sr-only">Jugador, tienda o evento</span>
          <input ref={entrada} type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setTexto('')} placeholder="Jugador, tienda o evento…"
            className="flex-1 min-w-0 h-14 bg-transparent text-base text-on-surface placeholder:text-outline outline-none [&::-webkit-search-cancel-button]:hidden" />
          {texto && (
            <button type="button" onClick={() => { setTexto(''); entrada.current?.focus() }} aria-label="Borrar búsqueda"
              className="w-11 h-11 -mr-3 grid place-items-center text-outline hover:text-on-surface"><Icono nombre="close" /></button>
          )}
        </label>
        <p role="status" aria-live="polite" className="font-body-sm text-body-sm text-on-surface-variant">
          {buscado ? consultas.every((c) => c.isSuccess) && <><strong className="text-on-surface">{resumen || 'Nada'}</strong> para “{buscado}”</> : 'Escribí un nombre'}
        </p>
      </div>

      <section className="max-w-[820px] flex flex-col gap-3" aria-label="Resultados">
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
            {jugadores.length > 0 && (
              <>
                <Subtitulo>{buscado ? 'Jugadores' : 'Top de la general'}</Subtitulo>
                <ul aria-label="Jugadores" className={`flex flex-col gap-1 transition-opacity ${busqueda.isFetching ? 'opacity-60' : ''}`}>
                  {jugadores.map((j) => <li key={j.id}><Resultado jugador={j} /></li>)}
                </ul>
              </>
            )}
            {tiendas.length > 0 && <Tiendas tiendas={tiendas} />}
            {eventos.length > 0 && <Eventos key={buscado} eventos={eventos} />}
          </>
        )}
      </section>

    </div>
  )
}

function Subtitulo({ children }: { children: string }) {
  return <h2 className="mt-4 font-headline-md text-[28px] leading-8 font-semibold text-on-surface">{children}</h2>
}

function Tiendas({ tiendas }: { tiendas: TiendaDetalle[] }) {
  return (
    <>
      <Subtitulo>Tiendas</Subtitulo>
      <ul aria-label="Tiendas" className="flex flex-col gap-1">
        {tiendas.map((t) => (
          <li key={t.id}>
            <Fila to={`/tiendas/${t.id}`} titulo={t.nombre} detalle={[t.ciudad, t.provincia].filter(Boolean).join(', ')}>
              <LogoTienda regla={t.regla} subido={urlLogo(t)} className="h-11 w-11" />
            </Fila>
          </li>
        ))}
      </ul>
    </>
  )
}

/** Del más reciente al más viejo; si son muchos, los primeros y un botón para ver el resto. */
function Eventos({ eventos }: { eventos: Evento[] }) {
  const { data: tiendas = [] } = useTiendasActivas()
  const [todos, setTodos] = useState(false)
  return (
    <>
      <Subtitulo>Eventos</Subtitulo>
      <ul aria-label="Eventos" className="flex flex-col gap-1">
        {(todos ? eventos : eventos.slice(0, EVENTOS_A_LA_VISTA)).map((e) => (
          <li key={e.id}><FilaEvento evento={e} donde={[e.tienda, tiendas.find((t) => t.id === e.tiendaId)?.provincia].filter(Boolean).join(', ')} /></li>
        ))}
      </ul>
      {!todos && eventos.length > EVENTOS_A_LA_VISTA && (
        <button type="button" onClick={() => setTodos(true)} className={`${BOTON_SECUNDARIO} self-start`}>
          Ver los {eventos.length} eventos
        </button>
      )}
    </>
  )
}

function Resultado({ jugador: j }: { jugador: JugadorBusqueda }) {
  return (
    <Fila to={`/jugadores/${j.id}`} titulo={j.nombre} detalle={j.posicionGeneral !== null ? `${j.posicionGeneral}.º en el Entretienda, ${j.totalGeneral} puntos` : undefined}>
      <span aria-hidden="true" className="flex-none w-11 h-11 grid place-items-center bg-surface-container-high font-headline-sm text-2xl text-primary">{inicial(j.nombre)}</span>
    </Fila>
  )
}

function Fila({ to, titulo, detalle, children }: { to: string; titulo: string; detalle?: string; children: ReactNode }) {
  return (
    <Link to={to} className={`flex items-center gap-4 min-h-17 px-4 py-2.5 transition-colors ${filaClara(false)}`}>
      {children}
      <span className="flex-1 min-w-0">
        <span className="block font-headline-sm text-headline-sm text-on-surface">{titulo}</span>
        {detalle && <span className="block font-body-sm text-body-sm text-on-surface-variant">{detalle}</span>}
      </span>
      <Icono nombre="chevron_right" className="text-outline" />
    </Link>
  )
}
