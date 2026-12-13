// Rivalidades de un jugador a partir de sus enfrentamientos: su "hijo" (al que más veces le ganó),
// su "papá" (contra el que más perdió) y "la fija" (contra el que más jugó). Los byes y los partidos en juego no cuentan.

import type { JugadorRef, PartidoJugador } from '../api/tipos'

export interface Rivalidad {
  rival: JugadorRef
  victorias: number
  derrotas: number
  empates: number
  partidos: number
}

interface Rivalidades {
  hijo: Rivalidad | null
  bestiaNegra: Rivalidad | null
  masFrecuente: Rivalidad | null
}

export function rivalidadesDe(partidos: PartidoJugador[]): Rivalidades {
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
  const todas = [...porRival.values()]

  /** El de mayor valor; si empatan, el de mejor desempate, y después por nombre. */
  const mejor = (valor: (r: Rivalidad) => number, desempate: (r: Rivalidad) => number) =>
    todas
      .filter((r) => valor(r) > 0)
      .sort((a, b) => valor(b) - valor(a) || desempate(b) - desempate(a) || a.rival.nombre.localeCompare(b.rival.nombre))[0] ?? null

  return {
    // a igual cantidad de victorias, el más desparejo a su favor
    hijo: mejor((r) => r.victorias, (r) => r.victorias - r.derrotas),
    // a igual cantidad de derrotas, el más desparejo en su contra
    bestiaNegra: mejor((r) => r.derrotas, (r) => r.derrotas - r.victorias),
    masFrecuente: mejor((r) => r.partidos, (r) => r.victorias - r.derrotas),
  }
}
