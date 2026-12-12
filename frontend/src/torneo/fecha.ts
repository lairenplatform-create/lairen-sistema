// Ayudas para mostrar una fecha (standing y mesas).

import type { Balance, Fecha, JugadorRef, Ronda } from '../api/tipos'

/** La próxima fecha a jugarse: la que empieza antes (las que no tienen horario van al final). */
export function proximaFecha(proximas: Fecha[] | undefined): Fecha | undefined {
  const clave = (f: Fecha) => f.inicio ?? (f.dia ? `${f.dia}T23:59:59Z` : '9999')
  return [...(proximas ?? [])].sort((a, b) => clave(a).localeCompare(clave(b)))[0]
}

export interface Cruce {
  mesa: number | null
  /** null si le tocó bye. */
  rival: JugadorRef | null
}

/** Mesa y rival de cada jugador en una ronda. */
export function crucesDe(ronda: Ronda | undefined): Map<number, Cruce> {
  const cruces = new Map<number, Cruce>()
  for (const p of ronda?.partidos ?? []) {
    cruces.set(p.jugadorA.id, { mesa: p.mesa, rival: p.jugadorB })
    if (p.jugadorB) cruces.set(p.jugadorB.id, { mesa: p.mesa, rival: p.jugadorA })
  }
  return cruces
}

/** "3-1-0" (victorias-derrotas-empates). Los byes van aparte. */
export function textoRecord(r: Balance) {
  return `${r.victorias}-${r.derrotas}-${r.empates}`
}

/** "1" → "Ronda 1"; "Top 8" queda igual. */
export function nombreRonda(etiqueta: string) {
  return /^\d+$/.test(etiqueta) ? `Ronda ${etiqueta}` : etiqueta
}
