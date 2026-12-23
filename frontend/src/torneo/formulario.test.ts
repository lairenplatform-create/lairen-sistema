import { describe, expect, it } from 'vitest'
import { errorPremios, leerDia, premiosDe, renglonDe, siguientePremio } from './formulario'
import { cuantasRondas, entranAlCorte, puestosDe } from './top'

describe('crear un evento', () => {
  it('lee la fecha como se escriba', () => {
    const hoy = '2026-12-14'
    expect(leerDia('19/12/2026', hoy)).toBe('2026-12-19')
    expect(leerDia('9-1-27', hoy)).toBe('2027-01-09')
    expect(leerDia('19.12', hoy)).toBe('2026-12-19')
    expect(leerDia('3/2', hoy)).toBe('2027-02-03') // ya pasó: el año que viene
    expect(leerDia('31/2/2027', hoy)).toBe('')
    expect(leerDia('mañana', hoy)).toBe('')
  })

  it('los premios de un top arrancan después del anterior', () => {
    const lista = [{ para: 't8', hasta: '', texto: 'Playmat' }, { para: '1', hasta: '', texto: 'Caja' }, { para: '2', hasta: '', texto: ' ' }]
    expect(premiosDe(lista)).toEqual([{ desde: 1, hasta: 1, descripcion: 'Caja' }, { desde: 2, hasta: 8, descripcion: 'Playmat' }])
    expect(premiosDe(premiosDe(lista).map(renglonDe))).toEqual(premiosDe(lista))
    expect(siguientePremio(lista).para).toBe('t16')
    expect(errorPremios([...lista, { para: 'otro', hasta: '8', texto: 'Otro' }])).toMatch(/mismo puesto/)
    expect(errorPremios([{ para: 'otro', hasta: '', texto: 'x' }])).toMatch(/hasta qué puesto/)
  })
})

describe('el corte', () => {
  const jugadores = Array.from({ length: 7 }, (_, i) => ({ id: i + 1, nombre: `J${i + 1}`, dropEnRonda: i === 6 ? 3 : null }))

  it('si no llenan la llave, los primeros pasan directo', () => {
    const { entran, llave, afuera } = entranAlCorte(jugadores, 8)
    expect([entran.length, llave, afuera]).toEqual([6, 8, undefined])
    expect(entranAlCorte(jugadores, 4)).toMatchObject({ llave: 4, afuera: { id: 5 } })
  })

  it('el puesto sale del lugar en la llave', () => {
    const [a, b, c, d, e, f] = jugadores
    expect([...puestosDe([[a, null], [d, e], [b, null], [c, f]])]).toEqual([[1, 1], [4, 4], [5, 5], [2, 2], [3, 3], [6, 6]])
  })

  it('las rondas de suizo son las del back', () => expect([4, 9, 17, 33, 65].map(cuantasRondas)).toEqual([3, 4, 5, 6, 7]))
})
