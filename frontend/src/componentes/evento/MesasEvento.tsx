// Las mesas de una ronda: una fila por mesa, con las vidas de cada uno si se está jugando y la corona del que ganó.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { JugadorRef, LadoMesa, MesaVivo, Partido, Ronda } from '../../api/tipos'
import { esLaMesa, nombreRonda } from '../../torneo/evento'
import { CampoBusqueda } from '../../ui/filtros'
import { coincide } from '../../ui/formato'
import { Icono } from '../../ui/Icono'

export function MesasEvento({ rondas, elegida, elegir, vivas = [], viendoMazos = false, yo, espera }: {
  rondas: Ronda[]
  elegida: Ronda
  elegir: (ronda: number) => void
  /** Las mesas en juego, con las vidas (se actualizan solas). */
  vivas?: MesaVivo[]
  /** Los 5 minutos de ver el mazo rival (B9). */
  viendoMazos?: boolean
  yo?: number | null
  /** Lo que se ve mientras llegan los partidos de la ronda elegida. */
  espera?: ReactNode
}) {
  const [buscar, setBuscar] = useState('')
  const orden = (p: Partido) => (esMia(p, yo) ? 0 : p.mesa ?? Infinity) // la mía, primera
  const partidos = [...elegida.partidos].sort((a, b) => orden(a) - orden(b))
  const vistos = partidos.filter((p) => esLaMesa(buscar, p.mesa) || coincide(buscar, p.jugadorA.nombre, p.jugadorB?.nombre ?? null))
  const enJuego = partidos.filter((p) => p.resultado === 'EN_JUEGO').length
  const conMesa = partidos.filter((p) => p.mesa !== null).length

  return (
    <div className="flex flex-col gap-4">
      {rondas.length > 1 && (
        <div role="tablist" aria-label="Ronda" className="flex flex-wrap gap-1">
          {rondas.map((r) => (
            <button key={r.ronda} type="button" role="tab" aria-selected={r.ronda === elegida.ronda} onClick={() => elegir(r.ronda)}
              className={`flex-1 min-h-11 px-3 font-body-sm text-body-sm font-semibold whitespace-nowrap transition-colors ${
                r.ronda === elegida.ronda ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
              }`}>
              {nombreRonda(r.etiqueta)}
            </button>
          ))}
        </div>
      )}
      {espera ?? <>
      <p className="font-body-md text-body-md text-on-surface-variant">
        {rondas.length === 1 && `${nombreRonda(elegida.etiqueta)}. `}
        {viendoMazos ? 'Están viendo los mazos. La partida empieza cuando termina el tiempo.' : enJuego > 0 ? `${enJuego} de ${conMesa} mesas en juego.${vivas.length ? ' El número es la vida de cada uno.' : ''}` : `${conMesa} ${conMesa === 1 ? 'mesa' : 'mesas'}.`}
      </p>
      <CampoBusqueda etiqueta="Buscar en las mesas" texto="Buscar jugador o mesa" valor={buscar} cambiar={setBuscar} />
      {!vistos.length && <p className="text-[15px] leading-[22px] text-on-surface-variant">No hay ninguna mesa así.</p>}
      <ul className="flex flex-col gap-1" aria-label={`Mesas de ${nombreRonda(elegida.etiqueta)}`}>
        {vistos.map((p, i) => (
          <li key={p.mesa ?? `bye-${i}`}><Mesa partido={p} viendoMazos={viendoMazos} viva={viendoMazos ? undefined : vivas.find((m) => m.a.jugadorId === p.jugadorA.id)} yo={yo} /></li>
        ))}
      </ul>
      </>}
    </div>
  )
}

const esMia = (p: Partido, yo?: number | null) => !!yo && (p.jugadorA.id === yo || p.jugadorB?.id === yo)

function Mesa({ partido: p, viva, viendoMazos, yo }: { partido: Partido; viva?: MesaVivo; viendoMazos: boolean; yo?: number | null }) {
  const enJuego = p.resultado === 'EN_JUEGO'
  const mia = esMia(p, yo)
  const vidas = (l: LadoMesa) => <span aria-label={`${l.nombre}: ${l.vidas} vidas`}>{l.vidas}</span>
  return (
    <article aria-label={p.mesa ? `Mesa ${p.mesa}` : 'Pase gratis'}
      className={`grid grid-cols-[64px_minmax(0,1fr)_auto] md:grid-cols-[64px_1fr_auto_1fr] items-center gap-x-3 min-h-14 px-3 max-md:py-2 md:px-4 text-[15px] ${mia ? 'bg-secondary-container' : 'bg-surface-container-low'}`}>
      <span className={`font-body-sm text-body-sm ${p.jugadorB ? 'max-md:row-span-2' : ''} ${mia ? 'font-semibold text-primary' : 'text-outline'}`}>
        {p.mesa ? `Mesa ${p.mesa}` : ''}
        {viva?.b && viva.enJuego && !!viva.turnoAdicional && <span className="block whitespace-nowrap text-primary">Turno {viva.turnoAdicional}/6</span>}
      </span>
      <Jugador jugador={p.jugadorA} partido={p} yo={yo} derecha />
      {p.jugadorB === null ? <span className="md:col-span-2 text-on-surface-variant">Pase gratis</span> : (
        <>
          <span className="max-md:col-start-3 max-md:row-start-1 max-md:row-span-2 max-md:flex max-md:flex-col max-md:items-end md:min-w-12 text-center font-headline-sm text-2xl leading-7 lining-nums datos whitespace-nowrap">
            {viva?.b && viva.enJuego ? <>{vidas(viva.a)}<span className="max-md:hidden"> – </span>{vidas(viva.b)}</>
              : <span className="font-body-sm text-body-sm text-outline">{enJuego ? (viva && !viva.enJuego ? 'Terminada' : viendoMazos ? 'vs' : 'En juego') : p.resultado === 'EMPATE' ? 'Empate' : 'vs'}</span>}
          </span>
          <Jugador jugador={p.jugadorB} partido={p} yo={yo} />
        </>
      )}
    </article>
  )
}

function Jugador({ jugador, partido, yo, derecha = false }: { jugador: JugadorRef; partido: Partido; yo?: number | null; derecha?: boolean }) {
  const gano = partido.ganadorId === jugador.id && partido.jugadorB !== null
  const perdio = partido.ganadorId !== null && partido.ganadorId !== jugador.id
  return (
    <span className={`min-w-0 flex items-center gap-1.5 max-md:col-start-2 max-md:min-h-7 flex-row-reverse justify-end ${derecha ? 'md:flex-row' : ''}`}>
      {gano && <><Icono nombre="crown" relleno className="text-primary text-[18px]" /><span className="sr-only">Ganó</span></>}
      <Link to={`/jugadores/${jugador.id}`} className={`truncate hover:underline ${gano ? 'font-bold text-primary' : perdio ? 'text-outline line-through' : 'font-semibold text-on-surface'}`}>
        {jugador.id === yo ? 'Vos' : jugador.nombre}
      </Link>
    </span>
  )
}
