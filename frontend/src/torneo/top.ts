// Las llaves del top y cómo le va a cada jugador ahí adentro.

import type { EventoDetalle, JugadorRef, Partido, Ronda } from '../api/tipos'
import { esDelTop } from './evento'

export interface Llave { titulo: string; partidos: (Partido | null)[] }

/** Con cuántas partidas quedan: "Cuartos" (la columna), "Cuartos de final" (la partida) y "cuartos" (jugás en…). */
const NOMBRES: Record<number, [columna: string, partida: string, enFrase: string]> = {
  1: ['Final', 'Final', 'la final'],
  2: ['Semifinales', 'Semifinal', 'semifinales'],
  4: ['Cuartos', 'Cuartos de final', 'cuartos'],
  8: ['Octavos', 'Octavos de final', 'octavos'],
}
export const nombreLlave = (partidas: number) => NOMBRES[partidas] ?? [`Ronda de ${partidas * 2}`, `Ronda de ${partidas * 2}`, `ronda de ${partidas * 2}`]

/** Una columna por ronda del top, con las que faltan vacías. */
export function llavesDe(rondas: Ronda[]): Llave[] {
  const columnas: Llave[] = rondas.filter(esDelTop).map((r) => ({ titulo: nombreLlave(r.partidos.length)[0], partidos: r.partidos }))
  for (let n = (columnas.at(-1)?.partidos.length ?? 0) / 2; n >= 1; n /= 2) {
    columnas.push({ titulo: nombreLlave(n)[0], partidos: Array<null>(n).fill(null) })
  }
  return columnas
}

/** El puesto con el que entró cada uno, por su lugar en la primera ronda del top (1.º con 8.º, 4.º con 5.º...). */
export function puestosDe(primera: [a: JugadorRef, b: JugadorRef | null][]) {
  let orden = [1, 2]
  while (orden.length < primera.length * 2) {
    const total = orden.length * 2 + 1
    orden = orden.flatMap((x) => [x, total - x])
  }
  return new Map(primera.flat().flatMap((j, i) => (j ? [[j.id, orden[i]] as const] : [])))
}

/** Cuántas rondas de suizo se juegan (como Emparejador en el back). */
export const cuantasRondas = (jugadores: number) => (jugadores <= 8 ? 3 : jugadores <= 16 ? 4 : jugadores <= 32 ? 5 : jugadores <= 64 ? 6 : 7)

/** Los que entran al corte, el primero que queda afuera y el tamaño de la llave: si no la llenan, los primeros pasan directo. */
export function entranAlCorte<T extends { dropEnRonda: number | null }>(jugadores: T[], topCut: number) {
  const activos = jugadores.filter((j) => j.dropEnRonda === null)
  const entran = activos.slice(0, topCut)
  let llave = 2
  while (llave < entran.length) llave *= 2
  return { entran, llave, afuera: activos.at(entran.length) }
}

const juega = (p: Partido | null, id: number) => !!p && (p.jugadorA.id === id || p.jugadorB?.id === id)
const rivalDe = (p: Partido, id: number) => (p.jugadorA.id === id ? p.jugadorB : p.jugadorA)
const perdedor = (p: Partido) => (p.ganadorId === p.jugadorA.id ? p.jugadorB : p.jugadorA)

export interface Paso { ronda: string; rival: JugadorRef | null; estado: 'gano' | 'perdio' | 'juega' | 'falta' }

/** Cómo voy en el top; null si el evento todavía no llegó. */
export function miTop({ evento, rondas, standing, premios }: EventoDetalle, yo: number) {
  const llaves = llavesDe(rondas)
  if (!llaves.length) return null
  const lugar = (id: number) => standing.find((f) => f.jugador.id === id)?.posicion ?? 0
  const mia = standing.find((f) => f.jugador.id === yo)
  const cantidad = evento.topCut ?? llaves[0].partidos.length * 2
  const base = { cantidad, puesto: mia?.posicion ?? 0, puntos: mia?.puntos ?? 0, ultimo: standing[cantidad - 1] }
  if (!llaves[0].partidos.some((p) => juega(p, yo))) return { ...base, estado: 'afuera' as const, camino: [] as Paso[] }

  const d = llaves.findLastIndex((l) => l.partidos.some((p) => juega(p, yo)))
  const i = llaves[d].partidos.findIndex((p) => juega(p, yo))
  const partido = llaves[d].partidos[i]!
  const rival = rivalDe(partido, yo)
  const gane = partido.ganadorId === yo
  const perdi = partido.ganadorId !== null && !gane
  const camino = llaves.flatMap(({ partidos }, n): Paso[] => {
    const p = partidos.find((x) => juega(x, yo))
    if (!p) return perdi ? [] : [{ ronda: nombreLlave(partidos.length)[1], rival: null, estado: 'falta' }]
    return [{ ronda: nombreLlave(partidos.length)[1], rival: rivalDe(p, yo), estado: p.ganadorId === yo ? 'gano' : p.ganadorId ? 'perdio' : n === d ? 'juega' : 'falta' }]
  }).map((p) => ({ ...p, ronda: p.ronda.replace(' de final', '') }))
  const premioDe = (puesto: number) => premios.filter((p) => !p.delJuez && p.desde !== null && p.desde <= puesto && puesto <= (p.hasta ?? p.desde))[0]?.descripcion

  const partidas = llaves[d].partidos.length
  if (perdi) {
    // los que perdieron en la misma ronda se ordenan por el puesto con el que entraron
    const cayeron = llaves[d].partidos.flatMap((p) => (p?.ganadorId ? [perdedor(p)] : [])).map((j) => lugar(j?.id ?? 0)).sort((a, b) => a - b)
    const termine = cayeron.length === partidas ? partidas + cayeron.indexOf(lugar(yo)) + 1 : null
    return { ...base, estado: 'perdi' as const, camino, partidas, rival, termine, premio: termine ? premioDe(termine) : undefined }
  }
  if (gane && partidas === 1) return { ...base, estado: 'campeon' as const, camino, premio: premioDe(1) }
  if (gane) {
    const vecino = llaves[d].partidos[i ^ 1] ?? null
    const sigue = vecino?.ganadorId ? (vecino.ganadorId === vecino.jugadorA.id ? vecino.jugadorA : vecino.jugadorB) : null
    return { ...base, estado: 'pase' as const, camino, partidas: partidas / 2, rival: sigue, esperando: sigue ? null : vecino }
  }
  return { ...base, estado: 'juega' as const, camino, partidas, primera: d === 0, rival, lugarRival: rival ? lugar(rival.id) : 0 }
}
export type MiTop = NonNullable<ReturnType<typeof miTop>>
