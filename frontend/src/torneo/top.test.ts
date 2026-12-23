import { describe, expect, it } from 'vitest'
import type { EventoDetalle, Partido } from '../api/tipos'
import { miTop } from './top'

const j = (id: number) => ({ id, nombre: `J${id}` })
const p = (a: number, b: number, ganadorId: number | null) => ({ jugadorA: j(a), jugadorB: j(b), ganadorId }) as Partido
const cuartos = [p(1, 8, 1), p(4, 5, 5), p(2, 7, 2), p(3, 6, 6)]
const evento = (...rondas: [string, Partido[]][]) => ({
  evento: { topCut: 8 }, premios: [{ desde: 1, hasta: 1, descripcion: 'caja' }, { desde: 3, hasta: 4, descripcion: '6 sobres' }],
  standing: Array.from({ length: 9 }, (_, i) => ({ posicion: i + 1, jugador: j(i + 1), puntos: 10 - i })),
  rondas: [['1', []], ...rondas].map(([etiqueta, partidos], i) => ({ ronda: i + 1, etiqueta, partidos })),
}) as unknown as EventoDetalle

describe('miTop', () => {
  it('sin top todavía no hay nada; el que no entró queda afuera', () => {
    expect(miTop(evento(), 1)).toBeNull()
    expect(miTop(evento(['Cuartos', cuartos]), 9)).toMatchObject({ estado: 'afuera', puesto: 9, cantidad: 8 })
  })

  it('el que gana espera a su cruce y el que pierde sabe su puesto cuando termina la ronda', () => {
    const abierto = evento(['Cuartos', [p(1, 8, 1), p(4, 5, null), p(2, 7, 2), p(3, 6, 6)]])
    expect(miTop(abierto, 1)).toMatchObject({ estado: 'pase', partidas: 2, rival: null, esperando: { jugadorA: j(4) } })
    expect(miTop(abierto, 2)).toMatchObject({ estado: 'pase', rival: j(6) })
    expect(miTop(abierto, 8)).toMatchObject({ estado: 'perdi', termine: null })
    expect(miTop(evento(['Cuartos', cuartos]), 7)).toMatchObject({ termine: 7 }) // cayeron 3, 4, 7 y 8
  })

  it('semifinal perdida, final ganada y los premios', () => {
    const e = evento(['Cuartos', cuartos], ['Semifinal', [p(1, 5, 1), p(2, 6, 2)]], ['Final', [p(1, 2, 2)]])
    expect(miTop(e, 6)).toMatchObject({ termine: 4, premio: '6 sobres' })
    expect(miTop(e, 2)).toMatchObject({ estado: 'campeon', premio: 'caja' })
    expect(miTop(e, 2)!.camino.map((c) => [c.ronda, c.estado])).toEqual([['Cuartos', 'gano'], ['Semifinal', 'gano'], ['Final', 'gano']])
  })
})
