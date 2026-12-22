// Ayudas para mostrar un evento (standing y mesas).

import type { Balance, Evento, JugadorRef, MejorDe, MiInscripcion, Ronda, TipoEvento } from '../api/tipos'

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
  COPA: 'Copa',
  REGIONAL: 'Regional',
  CLASIFICATORIO: 'Clasificatorio',
  NACIONAL: 'Nacional',
  WINTER_CUP: 'Winter Cup',
  SUMMER_CUP: 'Summer Cup',
  REPECHAJE: 'Repechaje',
  CONCLAVE: 'Cónclave de Campeones',
}

/** Los que crea solo el admin. */
export const ESPECIALES: TipoEvento[] = ['COPA', 'REGIONAL', 'CLASIFICATORIO', 'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP', 'CONCLAVE']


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

/** "12 de 24 anotados". */
/** Los que faltan jugar: primero el que se juega ahora y después el más próximo. */
export function porJugar<T extends Pick<Evento, 'estado' | 'inicio'>>(eventos: T[]): T[] {
  const orden = (e: T) => (e.estado === 'EN_CURSO' ? '' : e.inicio ?? '9999')
  return eventos.filter((e) => e.estado !== 'TERMINADA').sort((a, b) => orden(a).localeCompare(orden(b)))
}

export const textoAnotados = (e: Evento) =>
  e.anotados == null ? null : e.cupo === null ? `${e.anotados} anotados` : `${e.anotados} de ${e.cupo} anotados`

/** Cómo estoy yo en ese evento, o null si no estoy. */
export function miEstado(m: MiInscripcion | undefined) {
  if (!m) return null
  if (m.lugarEspera !== null) return `En espera, ${m.lugarEspera}.º`
  return m.evento.pideLista && !m.deckList ? 'Te falta el mazo' : 'Estás anotado'
}

/** Las rondas del top tienen nombre ("Cuartos", "Final"); las suizas, número. */
export const esDelTop = (r: { etiqueta: string }) => !/^\d+$/.test(r.etiqueta)
