// Pantalla 4, buscador de jugadores: design/stitch/buscador_de_jugadores (desktop) y _mobile.
// Busca mientras se escribe (el texto queda en la URL: /buscar?q=...). Sin arquetipo, récord ni tienda
// principal (el buscador del back no los trae). En lugar del "Top de la semana" van los ganadores de cada
// tienda en la semana actual.

import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useBuscarJugadores, useFecha, useFechas, useTiendas } from '../api/consultas'
import type { Fecha, JugadorBusqueda, Tienda } from '../api/tipos'
import { useTitulo } from '../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { inicial } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { heraldica } from '../ui/tiendas'
import { useDemorado } from '../ui/useDemorado'

export function Buscar() {
  useTitulo('Buscar jugador')
  const [params, setParams] = useSearchParams()
  const [texto, setTexto] = useState(params.get('q') ?? '')
  const buscado = useDemorado(texto).trim()
  const busqueda = useBuscarJugadores(buscado)
  const entrada = useRef<HTMLInputElement>(null)

  // El texto buscado queda en la URL (se puede compartir y volver atrás)
  useEffect(() => {
    if ((params.get('q') ?? '') !== buscado) setParams(buscado ? { q: buscado } : {}, { replace: true })
  }, [buscado, params, setParams])

  useEffect(() => entrada.current?.focus(), [])

  const resultados = busqueda.data ?? []

  return (
    <div className="flex flex-col w-full">
      <section className="w-full relative overflow-hidden bg-surface-container-lowest">
        <div className="absolute -top-32 left-1/2 -translate-x-1/2 w-[36rem] h-96 bg-primary-container/10 blur-[120px] pointer-events-none rounded-full" />
        <div className="contenedor relative py-space-lg md:py-space-xl flex flex-col items-center text-center gap-space-sm">
          <span className="hidden md:flex items-center gap-1.5 px-3 py-1 bg-surface-container-high font-label-sm text-label-sm uppercase tracking-widest text-secondary">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary" /> Jugadores del torneo
          </span>
          <h1 className="hidden md:block font-display-hero text-display-hero text-on-surface">Buscador de jugadores</h1>
          <p className="hidden md:block font-body-md text-body-md text-on-surface-variant max-w-xl">
            Buscá por nombre, sin importar mayúsculas ni acentos.
          </p>

          <div className="w-full max-w-2xl md:mt-space-md bg-surface-container-low p-1.5">
            <label className="relative flex items-center gap-space-sm bg-surface-container-lowest px-space-md">
              <Icono nombre="search" className="text-primary-container text-[24px]" />
              <span className="sr-only">Nombre del jugador</span>
              <input ref={entrada} type="search" value={texto} onChange={(e) => setTexto(e.target.value)}
                onKeyDown={(e) => e.key === 'Escape' && setTexto('')}
                placeholder="Nombre del jugador…"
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
                  ? busqueda.isSuccess && <><strong className="text-on-surface">{resultados.length} {resultados.length === 1 ? 'jugador' : 'jugadores'}</strong> para “{buscado}”</>
                  : 'Escribí un nombre'}
              </span>
              <span className="hidden sm:inline">Orden: posición general</span>
            </div>
          </div>
        </div>
      </section>

      <section className="contenedor py-space-lg flex flex-col gap-space-sm" aria-label="Resultados">
        <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
          {buscado ? 'Jugadores que coinciden' : 'Top de la general'}
        </span>
        {busqueda.isPending ? (
          <Cargando texto="Buscando…" />
        ) : busqueda.isError ? (
          <MensajeError error={busqueda.error} reintentar={() => void busqueda.refetch()} />
        ) : resultados.length === 0 ? (
          <Vacio titulo={buscado ? `Nadie coincide con “${buscado}”` : 'Todavía no hay jugadores'}>
            {buscado && 'Probá con una parte del nombre o del apellido.'}
          </Vacio>
        ) : (
          <ul className={`flex flex-col gap-space-xs transition-opacity ${busqueda.isFetching ? 'opacity-60' : ''}`}>
            {resultados.map((j) => <li key={j.id}><Resultado jugador={j} /></li>)}
          </ul>
        )}
      </section>

      <GanadoresDeLaSemana />
    </div>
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

/** Ganadores de cada tienda en la semana más reciente (o quién va primero si la fecha está en vivo). */
function GanadoresDeLaSemana() {
  const { data: tiendas = [] } = useTiendas()
  const { data: fechas = [] } = useFechas()
  const jugadas = fechas.filter((f) => f.estado === 'TERMINADA' || f.estado === 'EN_CURSO')
  if (jugadas.length === 0 || tiendas.length === 0) return null
  const semana = Math.max(...jugadas.map((f) => f.semana))

  return (
    <section aria-label={`Ganadores de la semana ${semana}`} className="w-full bg-surface-container-lowest py-space-xl">
      <div className="contenedor flex flex-col gap-space-md">
        <div>
          <span className="flex items-center gap-1.5 font-label-sm text-label-sm uppercase tracking-widest text-secondary">
            <Icono nombre="military_tech" className="text-[16px]" /> Cuadro de honor
          </span>
          <h2 className="font-headline-md text-headline-md md:font-headline-lg md:text-headline-lg text-on-surface">Ganadores de la semana {semana}</h2>
        </div>
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-space-sm">
          {tiendas.map((t) => (
            <li key={t.id}><Ganador tienda={t} fecha={jugadas.find((f) => f.semana === semana && f.tiendaId === t.id)} /></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function Ganador({ tienda, fecha }: { tienda: Tienda; fecha: Fecha | undefined }) {
  const { data } = useFecha(fecha?.id)
  const h = heraldica(tienda.regla)
  const primero = data?.standing[0]
  const enVivo = fecha?.estado === 'EN_CURSO'

  return (
    <div className={`h-full bg-surface-container-low p-space-md flex flex-col gap-space-sm border-t-2 ${enVivo ? 'border-primary-container' : h.borde}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2">
          <LogoTienda regla={tienda.regla} className="h-6 w-6" />
          <span className="font-label-md text-label-md uppercase tracking-wider text-on-surface">{tienda.nombre}</span>
        </span>
        {enVivo && <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary-container">● En vivo</span>}
      </div>
      {!fecha ? (
        <span className="font-body-md text-body-md text-outline">Todavía no jugó esta semana.</span>
      ) : primero ? (
        <>
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">{enVivo ? 'Va primero' : 'Ganó la fecha'}</span>
          <Link to={`/jugadores/${primero.jugador.id}`} className="flex items-center gap-space-sm group">
            <span className="w-10 h-10 shrink-0 bg-surface-container-high flex items-center justify-center">
              <Icono nombre="emoji_events" relleno className="text-secondary" />
            </span>
            <span className="font-headline-sm text-headline-sm text-on-surface group-hover:text-primary transition-colors">{primero.jugador.nombre}</span>
          </Link>
          <Link to={`/fechas/${fecha.id}`} className="flex justify-between bg-surface-container-lowest px-3 py-2 font-label-md text-label-md text-on-surface-variant hover:text-on-surface datos">
            <span>{primero.puntos} pts · {primero.record.victorias}-{primero.record.derrotas}-{primero.record.empates}</span>
            <span className="text-outline">Ver fecha ›</span>
          </Link>
        </>
      ) : (
        <span className="font-body-md text-body-md text-outline">Cargando…</span>
      )}
    </div>
  )
}
