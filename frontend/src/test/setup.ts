import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vitest'
import { cerrarSesion } from '../api/sesion'
import { reiniciarEquipo } from '../mocks/equipo'
import { reiniciarInscripciones } from '../mocks/inscripcion'
import { reiniciarMesa } from '../mocks/mesa'
import { reiniciarRondas } from '../mocks/rondas'
import { servidor } from './servidor'

beforeAll(() => servidor.listen({ onUnhandledFrame: 'error' }))
afterEach(() => {
  servidor.resetHandlers()
  cleanup()
  cerrarSesion()
  localStorage.removeItem('torneo.modo') // el último modo elegido
  reiniciarInscripciones()
  reiniciarEquipo()
  reiniciarRondas()
  reiniciarMesa()
})
afterAll(() => servidor.close())
