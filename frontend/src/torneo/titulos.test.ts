import { expect, it } from 'vitest'
import type { EventoJugado } from '../api/tipos'
import { titulosDe } from './titulos'

const jugo = (nombre: string, mas: Partial<EventoJugado>) =>
  ({ eventoId: 1, nombre, dia: '2026-10-13', estado: 'TERMINADA', posicion: 1, tipo: 'TORNEO', deLiga: false, ...mas }) as EventoJugado

it('separa torneos de fechas de liga, los más importantes primero, y no cuenta lo que no ganó', () => {
  const { torneos, ligas } = titulosDe([
    jugo('Torneo de los lunes', {}), jugo('Liga de Antigua, fecha 2', { deLiga: true }), jugo('Nacional 2026', { tipo: 'NACIONAL' }),
    jugo('Copa Citadel', { tipo: 'COPA', posicion: 2 }), jugo('Regional Sur', { tipo: 'REGIONAL', estado: 'EN_CURSO' }),
  ])
  expect(torneos.map((t) => [t.nombre, t.trofeo, t.edicion])).toEqual([
    ['Nacional 2026', 'nacional', '13 oct 2026'], ['Torneo de los lunes', 'torneo', '13 oct 2026']])
  expect(ligas).toMatchObject([{ nombre: 'Liga de Antigua', corto: 'Fecha 2', edicion: 'Fecha 2, 2026' }])
})
