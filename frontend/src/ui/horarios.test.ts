import { expect, it } from 'vitest'
import { enRangos, porDia, textoDias } from './horarios'

const dia = (d: string, desde = '14:00', hasta = '22:00') => ({ dia: d, desde, hasta })

it('junta los días seguidos con el mismo horario y los vuelve a separar', () => {
  const dias = [dia('Martes'), dia('Miércoles'), dia('Jueves'), dia('Sábado', '11:00', '20:00'), dia('Domingo')]
  const rangos = enRangos(dias)
  expect(rangos.map(textoDias)).toEqual(['Martes a jueves', 'Sábado', 'Domingo'])
  expect(porDia(rangos)).toEqual(dias)
})

it('un rango puede dar la vuelta a la semana', () => {
  const rango = { desde: 'Sábado', hasta: 'Lunes', abre: '10:00', cierra: '20:00' }
  expect(porDia([rango]).map((h) => h.dia)).toEqual(['Sábado', 'Domingo', 'Lunes'])
  expect(textoDias(rango)).toBe('Sábado a lunes')
})
