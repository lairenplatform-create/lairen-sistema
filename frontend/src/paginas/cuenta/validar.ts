// Reglas de los formularios de la cuenta (las mismas que el back).

import { ApiError } from '../../api/cliente'

/** Mínimo 8 caracteres, con letras y números (como el back). Devuelve el problema o null. */
export function problemaClave(clave: string): string | null {
  if (clave.length < 8) return 'Tiene que tener al menos 8 caracteres'
  if (clave.length > 72) return 'Tiene que tener hasta 72 caracteres'
  if (!/\p{L}/u.test(clave) || !/\d/.test(clave)) return 'Tiene que tener letras y números'
  return null
}

/** Errores por campo del back (400 de validación). */
export function erroresDe(error: unknown): Record<string, string> {
  return error instanceof ApiError ? error.errores : {}
}
