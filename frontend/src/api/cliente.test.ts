import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { servidor, url } from '../test/servidor'
import { ApiError, consulta, pedir } from './cliente'
import { api } from './endpoints'
import { leerSesion } from './sesion'
import { entrarComo } from '../test/sesiones'

const enUnaHora = () => new Date(Date.now() + 3_600_000).toISOString()

describe('consulta', () => {
  it('arma la query string ignorando lo vacío', () => {
    expect(consulta({ tienda: 1, ciudad: undefined, estado: 'EN_CURSO', buscar: '' })).toBe('?tienda=1&estado=EN_CURSO')
    expect(consulta({})).toBe('')
  })
})

describe('pedir', () => {
  it('devuelve el JSON de una respuesta OK', async () => {
    const tiendas = await api.tiendas()
    expect(tiendas).toHaveLength(4) // las 3 de ejemplo y la nueva
  })

  it('manda los filtros como parámetros', async () => {
    let recibida = ''
    servidor.use(http.get(url('/api/eventos'), ({ request }) => {
      recibida = new URL(request.url).search
      return HttpResponse.json([])
    }))
    await api.eventos({ tienda: 2, estado: 'EN_CURSO' })
    expect(recibida).toBe('?tienda=2&estado=EN_CURSO')
  })

  it('convierte un ProblemDetail en ApiError con título, detalle y errores por campo', async () => {
    servidor.use(http.post(url('/api/admin/entretiendas'), () => HttpResponse.json(
      { title: 'Dato inválido', status: 400, detail: 'Hay campos con errores', errores: { nombre: 'no puede estar vacío' } },
      { status: 400, headers: { 'Content-Type': 'application/problem+json' } },
    )))
    const error = await api.crearEntretienda({ nombre: '', ligas: [1] }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 400, titulo: 'Dato inválido', message: 'Hay campos con errores' })
    expect((error as ApiError).errores).toEqual({ nombre: 'no puede estar vacío' })
  })

  it('lee Retry-After de un 429', async () => {
    servidor.use(http.post(url('/api/auth/login'), () => HttpResponse.json(
      { title: 'Demasiados intentos', status: 429, detail: 'Esperá' }, { status: 429, headers: { 'Retry-After': '60' } },
    )))
    const error = (await api.login('a', 'b').catch((e: unknown) => e)) as ApiError
    expect(error.status).toBe(429)
    expect(error.reintentarEn).toBe(60)
  })

  it('un error sin cuerpo JSON igual da un mensaje', async () => {
    servidor.use(http.get(url('/api/tablas/general'), () => new HttpResponse('Bad gateway', { status: 502 })))
    const error = (await api.tablaGeneral().catch((e: unknown) => e)) as ApiError
    expect(error).toMatchObject({ status: 502, titulo: 'Error del servidor' })
  })

  it('sin conexión da status 0', async () => {
    servidor.use(http.get(url('/api/tiendas/todas'), () => HttpResponse.error()))
    const error = (await api.tiendas().catch((e: unknown) => e)) as ApiError
    expect(error.sinConexion).toBe(true)
  })

  it('204 devuelve undefined', async () => {
    servidor.use(http.delete(url('/api/admin/eventos/3'), () => new HttpResponse(null, { status: 204 })))
    await expect(pedir('/api/admin/eventos/3', { metodo: 'DELETE', admin: true })).resolves.toBeUndefined()
  })
})

describe('sesión de admin', () => {
  it('manda el token en los pedidos de admin y no en los públicos', async () => {
    entrarComo('ADMIN', { token: 'tok-123', expiraEn: enUnaHora() })
    const headers: Record<string, string | null> = {}
    servidor.use(
      http.delete(url('/api/admin/eventos/5'), ({ request }) => {
        headers.admin = request.headers.get('Authorization')
        return new HttpResponse(null, { status: 204 })
      }),
      http.get(url('/api/tablas/general'), ({ request }) => {
        headers.publico = request.headers.get('Authorization')
        return HttpResponse.json({ filas: [] })
      }),
    )
    await api.borrarEvento(5)
    await api.tablaGeneral()
    expect(headers).toEqual({ admin: 'Bearer tok-123', publico: null })
  })

  it('un 401 en un pedido de admin cierra la sesión', async () => {
    entrarComo('ADMIN', { token: 'vencido', expiraEn: enUnaHora() })
    servidor.use(http.post(url('/api/admin/entretiendas'), () => HttpResponse.json({ title: 'No autorizado', status: 401 }, { status: 401 })))
    await expect(api.crearEntretienda({ nombre: 'X', ligas: [1] })).rejects.toMatchObject({ status: 401 })
    expect(leerSesion()).toBeNull()
  })

  it('una sesión vencida no se usa', () => {
    entrarComo('ADMIN', { token: 'viejo', expiraEn: new Date(Date.now() - 1000).toISOString() })
    expect(leerSesion()).toBeNull()
  })
})
