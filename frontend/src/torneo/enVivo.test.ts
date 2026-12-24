import { expect, it } from 'vitest'
import type { MesaVivo, MiMesa } from '../api/tipos'
import { cadaCuantoMiMesa, cadaCuantoVivo } from './enVivo'

const lado = (jugadorId: number) => ({ jugadorId, nombre: `J${jugadorId}`, vidas: 20, games: 0 })
const mesa = (cambio: Partial<MiMesa>) => ({ yo: lado(1), rival: lado(2), enJuego: true, ganadorId: null, corte: false, drop: false, ...cambio }) as MiMesa

it('mi partida se pide cada 3 segundos mientras se juega; después cada 10, y cada 30 si no juego más', () => {
  expect(cadaCuantoMiMesa(mesa({}))).toBe(3_000)
  expect(cadaCuantoMiMesa(mesa({ enJuego: false, ganadorId: 2 }))).toBe(10_000)
  expect(cadaCuantoMiMesa(mesa({ rival: null }))).toBe(10_000) // libre
  expect(cadaCuantoMiMesa(null)).toBe(10_000) // espera la ronda 1
  expect(cadaCuantoMiMesa(mesa({ enJuego: false, drop: true }))).toBe(30_000)
  expect(cadaCuantoMiMesa(mesa({ enJuego: false, corte: true, ganadorId: 2 }))).toBe(30_000)
  expect(cadaCuantoMiMesa(mesa({ enJuego: false, corte: true, ganadorId: 1 }))).toBe(10_000)
})

it('las demás mesas se piden cada 10 segundos si juego la ronda, y cada 30 si miro de afuera', () => {
  const mesas = [{ a: lado(1), b: lado(2) }, { a: lado(3), b: null }] as MesaVivo[]
  expect([1, 2, 3].map((yo) => cadaCuantoVivo(mesas, yo))).toEqual([10_000, 10_000, 10_000])
  expect([4, undefined].map((yo) => cadaCuantoVivo(mesas, yo))).toEqual([30_000, 30_000])
  expect(cadaCuantoVivo([], undefined)).toBe(10_000)
})
