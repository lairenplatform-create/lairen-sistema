// Back simulado con MSW para los tests (los mismos datos que el modo mock de desarrollo).
// Cada test puede pisar un handler con servidor.use(...).

import { setupServer } from 'msw/node'
import { EVENTOS } from '../mocks/datos'
import { crearHandlers } from '../mocks/handlers'

export { url } from '../mocks/handlers'
export { EVENTOS, TABLA_GENERAL, TABLAS_TIENDA, TIENDAS } from '../mocks/datos'

export const EVENTO_EN_CURSO = EVENTOS.find((f) => f.estado === 'EN_CURSO')!

export const servidor = setupServer(...crearHandlers())
