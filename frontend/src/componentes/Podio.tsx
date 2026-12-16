// Podio de los 3 primeros, con las medallas de DESIGN.md (Rank Shields: oro, plata y bronce): franja, insignia
// y puntos en el metal de cada puesto. En lugar del mazo y el récord (el back no los tiene) van los eventos jugados.

import { Link } from 'react-router'
import type { FilaTabla } from '../api/tipos'
import { nombreCorto, porcentaje } from '../ui/formato'
import { Icono } from '../ui/Icono'

interface Medalla {
  nombre: string
  /** Degradé metálico: franja superior e insignia. */
  metal: string
  /** Color del metal para textos (puntos, nombre de la medalla). */
  texto: string
  /** Borde fino de la tarjeta. */
  borde: string
  /** Brillo de la franja y la insignia. */
  brillo: string
}

const MEDALLAS: Record<1 | 2 | 3, Medalla> = {
  1: {
    nombre: 'Oro',
    metal: 'bg-gradient-to-br from-[#fef3c7] via-[#fbbf24] to-[#b45309]',
    texto: 'text-[#fbbf24]',
    borde: 'border-[#fbbf24]/40',
    brillo: 'shadow-[0_0_14px_rgba(251,191,36,0.55)]',
  },
  2: {
    nombre: 'Plata',
    metal: 'bg-gradient-to-br from-[#ffffff] via-[#d4d4d8] to-[#71717a]',
    texto: 'text-[#e4e4e7]',
    borde: 'border-[#d4d4d8]/30',
    brillo: 'shadow-[0_0_10px_rgba(212,212,216,0.35)]',
  },
  3: {
    nombre: 'Bronce',
    metal: 'bg-gradient-to-br from-[#fed7aa] via-[#f97316] to-[#9a3412]',
    texto: 'text-[#fb923c]',
    borde: 'border-[#f97316]/35',
    brillo: 'shadow-[0_0_10px_rgba(249,115,22,0.4)]',
  },
}

function medalla(posicion: number): Medalla {
  return MEDALLAS[Math.min(Math.max(posicion, 1), 3) as 1 | 2 | 3]
}

const etiqueta = (f: FilaTabla) => `${f.posicion}° ${f.jugador.nombre}, ${f.total} puntos`

export function Podio({ filas, provisoria }: { filas: FilaTabla[]; provisoria: boolean }) {
  const top = filas.slice(0, 3)
  if (top.length === 0) return null
  const [primero, ...resto] = top
  const oro = medalla(primero.posicion)

  return (
    <section aria-label="Podio">
      {/* Desktop: 2 · 1 · 3 */}
      <div className="hidden md:grid grid-cols-3 gap-space-md mb-8">
        {top.map((fila, i) => (
          <TarjetaDesktop key={fila.jugador.id} fila={fila} destacada={i === 0} provisoria={provisoria}
            orden={i === 0 ? 'order-2' : i === 1 ? 'order-1' : 'order-3'} />
        ))}
      </div>

      {/* Mobile: el primero grande y los otros dos al lado */}
      <div className="md:hidden flex flex-col gap-space-xs mb-space-md">
        <div className="flex items-center justify-between px-1">
          <span className="font-headline-sm text-headline-sm text-on-surface">Podio</span>
          <span className="font-label-sm text-label-sm text-outline uppercase tracking-widest">Top 3</span>
        </div>
        <Link to={`/jugadores/${primero.jugador.id}`} aria-label={etiqueta(primero)}
          className={`relative overflow-hidden bg-surface-container-high p-space-sm shadow-md border ${oro.borde}`}>
          <div className={`absolute top-0 left-0 w-full h-1 ${oro.metal}`} />
          <div className="absolute -right-8 -bottom-8 w-28 h-28 rounded-full bg-secondary/20 blur-2xl pointer-events-none" />
          <div className="relative z-10 flex items-center justify-between gap-space-sm">
            <div className="flex items-center gap-space-sm min-w-0">
              <Insignia m={oro} posicion={primero.posicion} corona tamano="w-12 h-14" />
              <div className="flex flex-col min-w-0">
                <span className="font-title-md text-title-md text-on-surface truncate">{nombreCorto(primero.jugador.nombre)}</span>
                <span className="font-body-sm text-body-sm text-outline">OMW {porcentaje(primero.promedioOponente)}</span>
              </div>
            </div>
            <div className="flex flex-col items-end shrink-0 pl-2">
              <span className={`font-display-hero-mobile text-display-hero-mobile font-bold leading-none datos ${oro.texto}`}>{primero.total}</span>
              <span className="font-label-sm text-label-sm text-outline uppercase tracking-widest">Puntos</span>
            </div>
          </div>
        </Link>
        {resto.length > 0 && (
          <div className="grid grid-cols-2 gap-space-xs">
            {resto.map((fila) => {
              const m = medalla(fila.posicion)
              return (
                <Link key={fila.jugador.id} to={`/jugadores/${fila.jugador.id}`} aria-label={etiqueta(fila)}
                  className={`relative overflow-hidden bg-surface-container p-space-sm flex flex-col justify-between gap-space-xs shadow-sm border ${m.borde}`}>
                  <div className={`absolute top-0 left-0 w-full h-1 ${m.metal}`} />
                  <div className="flex items-start justify-between">
                    <Insignia m={m} posicion={fila.posicion} tamano="w-8 h-9" chica />
                    <span className={`font-label-sm text-label-sm uppercase tracking-widest ${m.texto}`}>{m.nombre}</span>
                  </div>
                  <div>
                    <span className="font-body-md text-body-md text-on-surface font-semibold block truncate">{nombreCorto(fila.jugador.nombre)}</span>
                    <span className="font-body-sm text-body-sm text-outline block">OMW {porcentaje(fila.promedioOponente)}</span>
                  </div>
                  <div className="flex items-baseline justify-between pt-1">
                    <span className="font-label-sm text-label-sm text-outline uppercase tracking-wider">Pts</span>
                    <span className={`font-headline-sm text-headline-sm font-bold datos ${m.texto}`}>{fila.total}</span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

/** Insignia del puesto rellena con el metal (número oscuro, como una medalla). */
function Insignia({ m, posicion, tamano, corona = false, chica = false }: {
  m: Medalla
  posicion: number
  tamano: string
  corona?: boolean
  chica?: boolean
}) {
  return (
    <div className={`relative shrink-0 ${tamano} ${m.metal} ${m.brillo} flex flex-col items-center justify-center text-[#1c1917]`}>
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-white/50 via-transparent to-transparent pointer-events-none" />
      {corona && <Icono nombre="crown" relleno className="relative text-[14px] -mb-1" />}
      <span className={`relative font-serif font-bold leading-none ${chica ? 'text-title-md' : 'text-headline-md'}`}>{posicion}</span>
    </div>
  )
}

function TarjetaDesktop({ fila, destacada, provisoria, orden }: {
  fila: FilaTabla
  destacada: boolean
  provisoria: boolean
  orden: string
}) {
  const m = medalla(fila.posicion)
  return (
    <Link
      to={`/jugadores/${fila.jugador.id}`}
      aria-label={etiqueta(fila)}
      className={`${orden} group p-space-md flex flex-col justify-between relative overflow-hidden transition-colors border ${m.borde} ${
        destacada
          ? 'bg-gradient-to-b from-surface-container to-surface-container-low hover:bg-surface-container-high shadow-xl'
          : 'bg-surface-container-low hover:bg-surface-container shadow-md'
      }`}
    >
      <div className={`absolute top-0 left-0 w-full ${destacada ? 'h-1.5' : 'h-1'} ${m.metal} ${m.brillo}`} />
      {destacada && <div className="absolute -right-10 -bottom-10 w-36 h-36 bg-secondary/15 rounded-full blur-2xl pointer-events-none" />}
      <div>
        <div className="flex items-start justify-between">
          <div className="flex flex-col items-center gap-1">
            <Insignia m={m} posicion={fila.posicion} corona={destacada} tamano={destacada ? 'w-14 h-16' : 'w-12 h-14'} />
            <span className={`font-label-sm text-label-sm uppercase tracking-widest ${m.texto}`}>{m.nombre}</span>
          </div>
          {destacada && (
            <span className="font-label-sm text-label-sm text-primary uppercase tracking-widest">
              {provisoria ? 'Líder provisorio' : 'Líder'}
            </span>
          )}
        </div>
        <h3 className={`mt-4 text-on-surface tracking-wide group-hover:text-primary transition-colors ${
          destacada ? 'font-headline-md text-headline-md font-bold' : 'font-headline-sm text-headline-sm font-semibold'
        }`}>
          {fila.jugador.nombre}
        </h3>
      </div>
      <div className="mt-6 bg-surface-container-lowest p-3 flex items-center justify-between datos">
        <div>
          <span className={`font-label-sm text-label-sm uppercase block ${m.texto}`}>Puntos</span>
          <span className={`${destacada ? 'font-display-hero-mobile text-display-hero-mobile' : 'font-headline-md text-headline-md'} font-bold leading-none ${m.texto}`}>
            {fila.total}
          </span>
        </div>
        <div className="text-center">
          <span className="font-label-sm text-label-sm uppercase text-outline block">OMW%</span>
          <span className="font-title-md text-title-md text-on-surface">{porcentaje(fila.promedioOponente)}</span>
        </div>
        <div className="text-right">
          <span className="font-label-sm text-label-sm uppercase text-outline block">Eventos</span>
          <span className="font-title-md text-title-md text-on-surface">{fila.eventosJugados}</span>
        </div>
      </div>
    </Link>
  )
}
