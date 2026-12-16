// Mesas de una ronda: cada mesa es un partido 1 contra 1 a un solo game (sin BO3 ni marcador de games).
// Estilo de las tarjetas: Matchup Card de DESIGN.md (dos lados y un rombo "VS" en el medio).

import { Link } from 'react-router'
import type { FilaStanding, JugadorRef, Partido, Ronda } from '../../api/tipos'
import { nombreRonda } from '../../torneo/evento'
import { Icono } from '../../ui/Icono'

export function MesasEvento({ rondas, elegida, elegir, standing }: {
  rondas: Ronda[]
  elegida: Ronda
  elegir: (ronda: number) => void
  standing: FilaStanding[]
}) {
  const puntos = new Map(standing.map((f) => [f.jugador.id, f.puntos]))
  const partidos = [...elegida.partidos].sort((a, b) => (a.mesa ?? Infinity) - (b.mesa ?? Infinity))
  const enJuego = partidos.filter((p) => p.resultado === 'EN_JUEGO').length
  const conMesa = partidos.filter((p) => p.mesa !== null).length

  return (
    <div className="flex flex-col gap-space-sm">
      <div className="flex items-center justify-between gap-space-sm px-1">
        <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
          {conMesa} {conMesa === 1 ? 'mesa' : 'mesas'}
          {enJuego > 0 && <span className="text-primary-container"> · {enJuego} en juego</span>}
        </span>
      </div>

      {rondas.length > 1 && (
        <div role="tablist" aria-label="Ronda" className="flex flex-wrap gap-1 bg-surface-container-lowest p-1">
          {rondas.map((r) => (
            <button key={r.ronda} type="button" role="tab" aria-selected={r.ronda === elegida.ronda} onClick={() => elegir(r.ronda)}
              className={`px-3 py-1.5 font-label-sm text-label-sm uppercase tracking-wider transition-colors ${
                r.ronda === elegida.ronda
                  ? 'bg-surface-container-high text-secondary'
                  : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
              }`}>
              {nombreRonda(r.etiqueta)}
            </button>
          ))}
        </div>
      )}

      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-space-xs" aria-label={`Mesas de ${nombreRonda(elegida.etiqueta)}`}>
        {partidos.map((p, i) => (
          <li key={p.mesa ?? `bye-${i}`}><Mesa partido={p} puntos={puntos} /></li>
        ))}
      </ul>
    </div>
  )
}

const ESTADO: Record<Partido['resultado'], { texto: string; clase: string }> = {
  EN_JUEGO: { texto: 'En juego', clase: 'text-primary-container' },
  VICTORIA: { texto: 'Terminada', clase: 'text-outline' },
  DERROTA: { texto: 'Terminada', clase: 'text-outline' },
  EMPATE: { texto: 'Empate', clase: 'text-secondary' },
  BYE: { texto: 'Bye', clase: 'text-outline' },
}

function Mesa({ partido: p, puntos }: { partido: Partido; puntos: Map<number, number> }) {
  const enJuego = p.resultado === 'EN_JUEGO'
  const estado = ESTADO[p.resultado]

  return (
    <article
      aria-label={p.mesa ? `Mesa ${p.mesa}` : 'Bye'}
      className={`bg-surface-container-low p-space-sm flex flex-col gap-2 ${enJuego ? 'animate-respirar' : ''}`}
    >
      <div className="flex items-center justify-between">
        <span className="font-label-md text-label-md uppercase tracking-wider text-on-surface-variant">
          {p.mesa ? `Mesa ${p.mesa}` : 'Sin mesa'}
        </span>
        <span className={`flex items-center gap-1.5 font-label-sm text-label-sm uppercase tracking-widest ${estado.clase}`}>
          {enJuego && <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse" />}
          {estado.texto}
        </span>
      </div>

      {p.jugadorB === null ? (
        <Lado jugador={p.jugadorA} puntos={puntos.get(p.jugadorA.id)} gano={false} perdio={false} nota="Pasa con bye (gana la ronda)" />
      ) : (
        <div className="flex flex-col gap-1">
          <Lado jugador={p.jugadorA} puntos={puntos.get(p.jugadorA.id)} gano={p.ganadorId === p.jugadorA.id}
            perdio={p.ganadorId !== null && p.ganadorId !== p.jugadorA.id} />
          <div aria-hidden="true" className="flex items-center gap-2 text-outline-variant">
            <span className="h-px flex-1 bg-surface-container-highest" />
            <span className="w-6 h-6 rotate-45 bg-surface-container-high flex items-center justify-center">
              <span className="-rotate-45 font-label-sm text-label-sm text-outline">VS</span>
            </span>
            <span className="h-px flex-1 bg-surface-container-highest" />
          </div>
          <Lado jugador={p.jugadorB} puntos={puntos.get(p.jugadorB.id)} gano={p.ganadorId === p.jugadorB.id}
            perdio={p.ganadorId !== null && p.ganadorId !== p.jugadorB.id} />
        </div>
      )}
    </article>
  )
}

function Lado({ jugador, puntos, gano, perdio, nota }: {
  jugador: JugadorRef
  puntos: number | undefined
  gano: boolean
  perdio: boolean
  nota?: string
}) {
  return (
    <div className={`flex items-center justify-between gap-space-sm px-2 py-1.5 ${gano ? 'bg-secondary/10' : ''}`}>
      <div className="flex flex-col min-w-0">
        <Link to={`/jugadores/${jugador.id}`}
          className={`font-title-md text-title-md truncate hover:text-primary transition-colors ${perdio ? 'text-outline' : 'text-on-surface'}`}>
          {jugador.nombre}
        </Link>
        {nota && <span className="font-body-sm text-body-sm text-outline">{nota}</span>}
      </div>
      <span className="flex items-center gap-2 shrink-0">
        {puntos !== undefined && <span className="font-body-sm text-body-sm text-outline datos">{puntos} pts</span>}
        {gano && (
          <span className="flex items-center gap-1 font-label-sm text-label-sm uppercase tracking-widest text-secondary">
            <Icono nombre="emoji_events" relleno className="text-[16px]" /> Ganó
          </span>
        )}
      </span>
    </div>
  )
}
