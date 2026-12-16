// Cliente HTTP del back. Convierte los errores ProblemDetail en ApiError con un mensaje para mostrar.

import { cerrarSesion, leerSesion } from './sesion'
import type { ProblemDetail } from './tipos'

/** URL del back, sin barra final. */
export const API_URL = (import.meta.env.VITE_API_URL ?? 'http://localhost:8080').replace(/\/+$/, '')

export class ApiError extends Error {
  /** 0 si no se pudo conectar (back dormido, sin internet, CORS). */
  readonly status: number
  readonly titulo: string
  /** Errores por campo de la validación (400). */
  readonly errores: Record<string, string>
  /** Segundos a esperar (429). */
  readonly reintentarEn: number | null
  /** El ProblemDetail completo, para los errores con datos extra (codigo, email). */
  readonly problema: ProblemDetail

  constructor(status: number, titulo: string, detalle: string, errores: Record<string, string> = {},
              reintentarEn: number | null = null, problema: ProblemDetail = {}) {
    super(detalle)
    this.name = 'ApiError'
    this.status = status
    this.titulo = titulo
    this.errores = errores
    this.reintentarEn = reintentarEn
    this.problema = problema
  }

  /** Por ejemplo EMAIL_SIN_CONFIRMAR. */
  get codigo() {
    return this.problema.codigo ?? null
  }

  get sinConexion() {
    return this.status === 0
  }
}

type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface Opciones {
  metodo?: Metodo
  cuerpo?: unknown
  /** Manda el JWT de la sesión; si el back responde 401, cierra la sesión. */
  admin?: boolean
  signal?: AbortSignal
}

/** Arma "?a=1&b=2" con los parámetros definidos (ignora undefined, null y ""). */
export function consulta(params: object = {}): string {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  }
  const s = q.toString()
  return s ? `?${s}` : ''
}

export async function pedir<T>(ruta: string, { metodo = 'GET', cuerpo, admin = false, signal }: Opciones = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  const archivo = cuerpo instanceof FormData // el navegador arma el Content-Type con su separador
  if (cuerpo !== undefined && !archivo) headers['Content-Type'] = 'application/json'
  if (admin) {
    const sesion = leerSesion()
    if (sesion) headers.Authorization = `Bearer ${sesion.token}`
    // en modo tienda o juez, de qué tienda (la persona puede estar en varios equipos)
    if (sesion?.tienda && (sesion.rol === 'TIENDA' || sesion.rol === 'JUEZ')) headers['X-Tienda'] = String(sesion.tienda.id)
  }

  let respuesta: Response
  try {
    respuesta = await fetch(API_URL + ruta, {
      method: metodo,
      headers,
      body: cuerpo === undefined ? undefined : archivo ? cuerpo : JSON.stringify(cuerpo),
      signal,
    })
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e
    throw new ApiError(0, 'Sin conexión', 'No se pudo conectar con el servidor. Probá de nuevo en un momento.')
  }

  if (respuesta.ok) {
    if (respuesta.status === 204) return undefined as T
    const texto = await respuesta.text()
    return (texto ? JSON.parse(texto) : undefined) as T
  }

  if (respuesta.status === 401 && admin) cerrarSesion()
  throw await aError(respuesta)
}

async function aError(respuesta: Response): Promise<ApiError> {
  let problema: ProblemDetail = {}
  try {
    problema = (await respuesta.json()) as ProblemDetail
  } catch {
    // sin cuerpo o no es JSON (por ejemplo, un proxy caído)
  }
  const reintentar = Number(respuesta.headers.get('Retry-After'))
  return new ApiError(
    respuesta.status,
    problema.title ?? tituloPorDefecto(respuesta.status),
    problema.detail ?? 'Ocurrió un error inesperado.',
    problema.errores ?? {},
    Number.isFinite(reintentar) && reintentar > 0 ? reintentar : null,
    problema,
  )
}

function tituloPorDefecto(status: number) {
  if (status === 404) return 'No encontrado'
  if (status === 429) return 'Demasiados intentos'
  if (status >= 500) return 'Error del servidor'
  return 'Error'
}
