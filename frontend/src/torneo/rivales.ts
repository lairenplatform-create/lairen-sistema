// Cómo le fue a un jugador contra cada rival, a partir de sus partidos. Los byes y los partidos en juego no cuentan.

import type { JugadorRef, PartidoJugador } from '../api/tipos'

export interface Rivalidad {
  rival: JugadorRef
  victorias: number
  derrotas: number
  empates: number
  partidos: number
}

/** Todos sus rivales: primero contra los que más jugó. */
export function rivalidadesDe(partidos: PartidoJugador[]): Rivalidad[] {
  const porRival = new Map<number, Rivalidad>()
  for (const p of partidos) {
    if (!p.rival || p.resultado === 'BYE' || p.resultado === 'EN_JUEGO') continue
    const r = porRival.get(p.rival.id) ?? { rival: p.rival, victorias: 0, derrotas: 0, empates: 0, partidos: 0 }
    r.partidos++
    if (p.resultado === 'VICTORIA') r.victorias++
    else if (p.resultado === 'DERROTA') r.derrotas++
    else r.empates++
    porRival.set(p.rival.id, r)
  }
  return [...porRival.values()].sort((a, b) => b.partidos - a.partidos || a.rival.nombre.localeCompare(b.rival.nombre))
}
