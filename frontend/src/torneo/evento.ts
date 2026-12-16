// Ayudas para mostrar un evento (standing y mesas).

import type { Balance, Evento, JugadorRef, MejorDe, Ronda, TipoEvento } from '../api/tipos'

/** El próximo evento a jugarse: la que empieza antes (las que no tienen horario van al final). */
export function proximaEvento(proximas: Evento[] | undefined): Evento | undefined {
  const clave = (f: Evento) => f.inicio ?? (f.dia ? `${f.dia}T23:59:59Z` : '9999')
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

export const TIPOS_EVENTO: Record<TipoEvento, string> = {
  TORNEO: 'Torneo',
  FECHA_LIGA: 'Fecha de liga',
  COPA: 'Copa',
  REGIONAL: 'Regional',
  CLASIFICATORIO: 'Clasificatorio',
  NACIONAL: 'Nacional',
  WINTER_CUP: 'Winter Cup',
  SUMMER_CUP: 'Summer Cup',
}

/** Los que crea solo el admin. */
export const ESPECIALES: TipoEvento[] = ['COPA', 'REGIONAL', 'CLASIFICATORIO', 'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP']

/** Cómo se nombra un evento: su nombre, o "Semana 3" si es una fecha de liga. */
export function nombreEvento(e: { nombre: string | null; semana: number | null }) {
  return e.nombre ?? `Semana ${e.semana}`
}

/** Para los avisos del panel: "Antigua, semana 2" o el nombre del torneo. */
export function etiqueta(e: { nombre: string | null; tienda: string; semana: number | null }) {
  return e.nombre ?? `${e.tienda}, semana ${e.semana}`
}

/** Games que gana el match en esa ronda (B7): las suizas y el top se juegan a 1 o al mejor de 3. */
/** "1°" o "5° a 8°". */
export function rangoPremio(p: { desde: number; hasta: number }) {
  return p.desde === p.hasta ? `${p.desde}°` : `${p.desde}° a ${p.hasta}°`
}

export function paraGanar(e: { rondasSuizas: number | null; mejorDeSuizo: MejorDe; mejorDeTop: MejorDe }, ronda: number) {
  const corte = e.rondasSuizas !== null && ronda > e.rondasSuizas
  return Math.floor((corte ? e.mejorDeTop : e.mejorDeSuizo) / 2) + 1
}

/** "A 1 · Top al mejor de 3 · Sealed": cómo se juega, para la cabecera del evento. */
export function comoSeJuega(e: { topCut: number | null; mejorDeSuizo: MejorDe; mejorDeTop: MejorDe; formato: string | null }) {
  const partidas = (n: MejorDe) => (n === 1 ? 'a 1' : 'al mejor de 3')
  const top = e.topCut !== null && e.mejorDeTop !== e.mejorDeSuizo ? ` · Top ${partidas(e.mejorDeTop)}` : ''
  const texto = `${partidas(e.mejorDeSuizo)}${top}${e.formato ? ` · ${e.formato}` : ''}`
  return texto[0].toUpperCase() + texto.slice(1)
}
