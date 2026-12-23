import { expect, it } from 'vitest'
import { diasDeLiga } from './liga'

it('arma los días de la liga por semana, cada dos o el mismo día de cada mes', () => {
  expect(diasDeLiga('2027-02-05', 'SEMANA', 3)).toEqual(['2027-02-05', '2027-02-12', '2027-02-19'])
  expect(diasDeLiga('2026-12-25', 'DOS_SEMANAS', 2)).toEqual(['2026-12-25', '2027-01-08'])
  expect(diasDeLiga('2027-02-12', 'MES', 3)).toEqual(['2027-02-12', '2027-03-12', '2027-04-09']) // segundo viernes
  expect(diasDeLiga('2027-01-29', 'MES', 2)).toEqual(['2027-01-29', '2027-02-26']) // febrero no tiene quinto viernes
})
