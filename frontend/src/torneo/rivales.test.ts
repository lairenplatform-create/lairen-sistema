import { expect, it } from 'vitest'
import type { PartidoJugador, ResultadoPartido } from '../api/tipos'
import { rivalidadesDe } from './rivales'

const partido = (rivalId: number | null, resultado: ResultadoPartido): PartidoJugador => ({
  eventoId: 1, nombre: 'Torneo', dia: null, tiendaId: 1, tienda: 'X', ronda: 1, etiquetaRonda: '1', mesa: 1,
  rival: rivalId === null ? null : { id: rivalId, nombre: `J${rivalId}` },
  resultado, gamesAFavor: null, gamesEnContra: null,
})

it('junta los partidos por rival, primero contra los que más jugó, sin contar byes ni partidos en juego', () => {
  const r = rivalidadesDe([
    partido(3, 'DERROTA'), partido(2, 'EMPATE'), partido(null, 'BYE'), partido(5, 'EN_JUEGO'),
    partido(4, 'VICTORIA'), partido(4, 'DERROTA'), partido(4, 'VICTORIA'),
  ])
  expect(r.map((x) => x.rival.id)).toEqual([4, 2, 3]) // el 2 y el 3 empatan: por nombre
  expect(r[0]).toMatchObject({ victorias: 2, empates: 0, derrotas: 1, partidos: 3 })
})
