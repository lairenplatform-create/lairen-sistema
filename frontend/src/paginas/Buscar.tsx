// Buscador de jugadores, tiendas y eventos (B28).
// Busca mientras se escribe (el texto queda en la URL: /buscar?q=...). Los jugadores y los eventos los busca el back;
// las tiendas se filtran acá, con la lista que ya usan las otras páginas.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useBuscarJugadores, useEventos, useMiCuenta, useTiendasActivas } from '../api/consultas'
import type { Evento, JugadorBusqueda, TiendaDetalle } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useTitulo } from '../layout/useTitulo'
import { TIPOS_EVENTO } from '../torneo/evento'
import { BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { inicial, momentoArgentina, normalizar } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { cuandoJuega, urlLogo } from '../ui/tiendas'
import { useDemorado } from '../ui/useDemorado'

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
  const busqueda = useBuscarJugadores(buscado, { enabled: !!buscado })
  const todasLasTiendas = useTiendasActivas()
  const susEventos = useEventos({ buscar: buscado }, { enabled: !!buscado })
  const consultas = [busqueda, todasLasTiendas, susEventos]
  const fallo = consultas.find((c) => c.isError)
  const entrada = useRef<HTMLInputElement>(null)

  // El texto buscado queda en la URL (se puede compartir y volver atrás)
  useEffect(() => {
    if ((params.get('q') ?? '') !== buscado) setParams(buscado ? { q: buscado } : {}, { replace: true })
  }, [buscado, params, setParams])

  useEffect(() => entrada.current?.focus(), [])

  const jugadores = buscado ? busqueda.data ?? [] : []
  const tiendas = buscado ? (todasLasTiendas.data ?? []).filter((t) => coincide(buscado, t.nombre, t.ciudad, t.provincia)) : []
  const eventos = buscado ? (susEventos.data ?? []).filter((e) => coincide(buscado, e.nombre, e.tienda, TIPOS_EVENTO[e.tipo])) : [] // se filtran también acá: mientras se escribe quedan los de la búsqueda anterior
  const resumen = [
    jugadores.length > 0 && cuantos(jugadores.length, 'jugador', 'jugadores'),
    tiendas.length > 0 && cuantos(tiendas.length, 'tienda', 'tiendas'),
    eventos.length > 0 && cuantos(eventos.length, 'evento', 'eventos'),
  ].filter(Boolean).join(' · ')

  return (
    <div className="contenedor pt-5 pb-8 md:py-10 flex flex-col gap-5">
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
          {buscado ? consultas.every((c) => c.isSuccess) && <><strong className="text-on-surface">{resumen || 'Nada'}</strong> para “{buscado}”</> : 'Escribí un nombre o un lugar.'}
        </p>
      </div>

      <section className="max-w-[820px] flex flex-col gap-3" aria-label="Resultados">
        {!buscado ? null : fallo ? (
          <MensajeError error={fallo.error} reintentar={() => void fallo.refetch()} />
        ) : consultas.some((c) => c.isPending) ? (
          <Cargando texto="Buscando…" />
        ) : jugadores.length + tiendas.length + eventos.length === 0 ? (
          <Vacio titulo={`Nada coincide con “${buscado}”`}>
            Probá con una parte del nombre.
          </Vacio>
        ) : (
          <>
            {jugadores.length > 0 && (
              <>
                <Subtitulo>Jugadores</Subtitulo>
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
  return <h2 className="mt-4 font-headline-md text-[22px] md:text-[28px] leading-8 font-semibold text-on-surface">{children}</h2>
}

function Tiendas({ tiendas }: { tiendas: TiendaDetalle[] }) {
  return (
    <>
      <Subtitulo>Tiendas</Subtitulo>
      <ul aria-label="Tiendas" className="flex flex-col gap-1">
        {tiendas.map((t) => (
          <li key={t.id}>
            <Fila to={`/tiendas/${t.id}`} titulo={t.nombre} detalle={[t.provincia ?? t.ciudad, cuandoJuega(t.diaJuego)?.toLowerCase()].filter(Boolean).join(', ')}>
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
  const de = (e: Evento) => tiendas.find((t) => t.id === e.tiendaId)
  const cuando = (inicio: string | null) => {
    const m = inicio ? momentoArgentina(inicio) : null
    return m && `${m.largo}, ${m.hora}`
  }
  return (
    <>
      <Subtitulo>Eventos</Subtitulo>
      <ul aria-label="Eventos" className="flex flex-col gap-1">
        {(todos ? eventos : eventos.slice(0, EVENTOS_A_LA_VISTA)).map((e) => (
          <li key={e.id}>
            <Fila to={`/eventos/${e.id}`} titulo={e.nombre} detalle={[cuando(e.inicio), e.tienda].filter(Boolean).join('. ')}>
              <LogoTienda regla={de(e)?.regla} subido={de(e) && urlLogo(de(e)!)} className="h-11 w-11" />
            </Fila>
          </li>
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
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  return (
    <Fila to={`/jugadores/${j.id}`} titulo={j.id === miId ? `${j.nombre} (vos)` : j.nombre} detalle={j.lugar ?? undefined}>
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
