import { describe, expect, it } from 'vitest'
import type { PartidoJugador, ResultadoPartido } from '../api/tipos'
import { rivalidadesDe } from './rivales'

const partido = (rivalId: number | null, resultado: ResultadoPartido): PartidoJugador => ({
  eventoId: 1, semana: 1, nombre: null, tiendaId: 1, tienda: 'X', ronda: 1, etiquetaRonda: '1', mesa: 1,
  rival: rivalId === null ? null : { id: rivalId, nombre: `J${rivalId}` },
  resultado, gamesAFavor: null, gamesEnContra: null,
})

describe('rivalidadesDe', () => {
  it('encuentra al hijo, la bestia negra y el rival más frecuente', () => {
    const r = rivalidadesDe([
      partido(2, 'VICTORIA'), partido(2, 'VICTORIA'), partido(2, 'DERROTA'),
      partido(3, 'DERROTA'), partido(3, 'DERROTA'),
      partido(4, 'EMPATE'), partido(4, 'VICTORIA'), partido(4, 'DERROTA'), partido(4, 'EMPATE'),
    ])
    expect(r.hijo?.rival.id).toBe(2) // 2 victorias (el 4 tiene 1)
    expect(r.bestiaNegra?.rival.id).toBe(3) // 2 derrotas y 0 victorias: gana el desempate contra el 2
    expect(r.masFrecuente?.rival.id).toBe(4) // 4 partidos
    expect(r.masFrecuente).toMatchObject({ victorias: 1, derrotas: 1, empates: 2, partidos: 4 })
  })

  it('no cuenta byes ni partidos en juego', () => {
    const r = rivalidadesDe([partido(null, 'BYE'), partido(5, 'EN_JUEGO')])
    expect(r).toEqual({ hijo: null, bestiaNegra: null, masFrecuente: null })
  })

  it('si nunca ganó no tiene hijo, y si nunca perdió no tiene bestia negra', () => {
    const r = rivalidadesDe([partido(2, 'EMPATE'), partido(3, 'EMPATE')])
    expect(r.hijo).toBeNull()
    expect(r.bestiaNegra).toBeNull()
    expect(r.masFrecuente?.rival.id).toBe(2) // empate en todo: por nombre
  })
})
