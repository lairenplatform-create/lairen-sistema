// Back simulado: lo usan el modo mock de desarrollo y los tests.

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type {
  Cuenta, EstadisticasTienda, EstadoEvento, Evento, EventoAdmin, JugadorUnido, LoginRespuesta, Modos, NuevaCuenta,
  Premio, PremioJuez, PremioTienda, SesionRespuesta, UsuarioPanel,
} from '../api/tipos'
import { detalleDeEvento, EVENTOS, NOMBRES, TABLA_GENERAL, TABLAS_TIENDA, TIENDAS } from './datos'
import { buscarJugadores, caraACara, existeJugador, partidosDe, perfilDe } from './jugadores'
import { handlersEquipo } from './equipo'
import { handlersLigas } from './ligas'
import { handlersPedidos } from './pedidos'
import { handlersInscripcion } from './inscripcion'
import { handlersMesa } from './mesa'
import { handlersRondas } from './rondas'

export const url = (ruta: string) => API_URL + ruta

const noEncontrado = (detail: string) =>
  HttpResponse.json({ type: 'about:blank', title: 'No encontrado', status: 404, detail }, { status: 404 })

/** @param espera simula la latencia del back (0 en los tests). */
export function crearHandlers(espera = 0) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  return [
    http.get(url('/api/tiendas'), async () => {
      await esperar()
      return HttpResponse.json(TIENDAS)
    }),
    http.get(url('/api/tablas/general'), async () => {
      await esperar()
      return HttpResponse.json(TABLA_GENERAL)
    }),
    http.get(url('/api/tablas/tiendas/:id'), async ({ params }) => {
      await esperar()
      const tabla = TABLAS_TIENDA[Number(params.id)]
      return tabla ? HttpResponse.json(tabla) : noEncontrado(`No existe la tienda ${params.id}`)
    }),
    http.get(url('/api/eventos'), async ({ request }) => {
      await esperar()
      const q = new URL(request.url).searchParams
      const tienda = q.get('tienda'), semana = q.get('semana'), estado = q.get('estado') as EstadoEvento | null
      return HttpResponse.json(EVENTOS.filter((f) =>
        (!tienda || f.tiendaId === Number(tienda)) && (!semana || f.semana === Number(semana)) && (!estado || f.estado === estado)))
    }),
    http.get(url('/api/eventos/:id'), async ({ params }) => {
      await esperar()
      const detalle = detalleDeEvento(Number(params.id))
      return detalle ? HttpResponse.json(detalle) : noEncontrado(`No existe el evento ${params.id}`)
    }),
    http.get(url('/api/jugadores'), async ({ request }) => {
      await esperar()
      return HttpResponse.json(buscarJugadores(new URL(request.url).searchParams.get('buscar') ?? ''))
    }),
    http.get(url('/api/jugadores/:id'), async ({ params }) => {
      await esperar()
      const perfil = perfilDe(Number(params.id))
      return perfil ? HttpResponse.json(perfil) : noEncontrado(`No existe el jugador ${params.id}`)
    }),
    http.get(url('/api/jugadores/:id/partidos'), async ({ params, request }) => {
      await esperar()
      const id = Number(params.id)
      if (!existeJugador(id)) return noEncontrado(`No existe el jugador ${params.id}`)
      const q = new URL(request.url).searchParams
      return HttpResponse.json(partidosDe(id, {
        tienda: q.get('tienda') ? Number(q.get('tienda')) : undefined,
        evento: q.get('evento') ? Number(q.get('evento')) : undefined,
      }))
    }),
    http.get(url('/api/jugadores/:id/vs/:rivalId'), async ({ params }) => {
      await esperar()
      const id = Number(params.id), rival = Number(params.rivalId)
      if (!existeJugador(id) || !existeJugador(rival)) return noEncontrado('No existe el jugador')
      if (id === rival) {
        return HttpResponse.json({ title: 'Dato inválido', status: 400, detail: 'Son el mismo jugador' }, { status: 400 })
      }
      return HttpResponse.json(caraACara(id, rival))
    }),
    ...handlersInscripcion(espera),
    ...handlersRondas(espera),
    ...handlersMesa(espera),
    ...handlersEquipo(espera),
    ...handlersLigas(espera),
    ...handlersPedidos(espera),
    ...handlersAdmin(esperar),
  ]
}

// ------------------------------------------------------------------- admin
// Sin estado: responden como el back pero no cambian los datos de ejemplo.

const invalido = (detail: string, title = 'Dato inválido') =>
  HttpResponse.json({ type: 'about:blank', title, status: 400, detail }, { status: 400 })

/** Las rutas de admin piden el JWT, como el back real. */
const sinToken = (request: Request) =>
  !request.headers.get('Authorization')?.startsWith('Bearer ')
    ? HttpResponse.json({ title: 'No autorizado', status: 401, detail: 'Falta el token de admin o es inválido o está vencido.' }, { status: 401 })
    : null

function eventoAdmin(f: Evento): EventoAdmin {
  return {
    id: f.id, tiendaId: f.tiendaId, tienda: f.tienda, semana: f.semana, tipo: f.tipo, nombre: f.nombre, mejorDeSuizo: f.mejorDeSuizo, mejorDeTop: f.mejorDeTop, formato: f.formato, pideLista: f.pideLista, listaHasta: f.listaHasta, verMazo: f.verMazo, dia: f.dia, inicio: f.inicio,
    estado: f.estado, definitiva: !f.provisoria, cargadaPor: 'admin', cupo: f.cupo, topCut: f.topCut, rondasSuizas: f.rondasSuizas, corte: null,
  }
}

const UNIDOS_DE_EJEMPLO: JugadorUnido[] = [
  { id: 16, nombre: NOMBRES[15], principal: { id: 1, nombre: NOMBRES[0] } },
]

const USUARIOS_DE_EJEMPLO: UsuarioPanel[] = [
  { id: 2, username: 'antigua', rol: 'DUENO', nombre: null, tiendaId: 2, tienda: 'Antigua', activo: true, deEquipo: true },
  { id: 4, username: 'martin', rol: 'JUEZ', nombre: 'Martín López', tiendaId: 2, tienda: 'Antigua', activo: true, deEquipo: true },
  { id: 5, username: 'sofia', rol: 'JUEZ', nombre: 'Sofía Pérez', tiendaId: 2, tienda: 'Antigua', activo: true, deEquipo: false },
  { id: 3, username: 'citadel', rol: 'DUENO', nombre: null, tiendaId: 3, tienda: 'Card Citadel', activo: true, deEquipo: true },
]

/** La cuenta del jugador del mock ("juanp"). */
export const CUENTA_DE_EJEMPLO: Cuenta = { id: 30, username: 'juanp', nombre: 'Juan Pérez', email: 'juan@mail.com', jugadorId: 1,
  conGoogle: false, tieneClave: true }

/** Los links de los mails del mock: este código sirve; cualquier otro, no. */
export const CODIGO_VALIDO = 'codigo-bueno'

/**
 * En el mock, "antigua" es la dueña de la tienda y "martin" su juez; "juanp" (o juan@mail.com) un jugador,
 * "mateo" tiene todos los modos (jugador, dueño de Antigua, juez de Card Citadel y admin) y "sinconfirmar"
 * un jugador que no confirmó el email; cualquier otro, admin.
 */
export const TIENDA_DEL_MOCK = { id: 2, nombre: 'Antigua' }
/** Una tienda que se registró sola y aprobó el admin (B3): no juega el torneo. */
export const TIENDA_NUEVA_DEL_MOCK = { tiendaId: 4, tienda: 'Dragon Shop' }

export function modosDelMock(usuario: string): Modos {
  const sinNada: Modos = { jugador: false, admin: false, tiendas: [] }
  const antigua = (rol: 'DUENO' | 'JUEZ') => ({ tiendaId: TIENDA_DEL_MOCK.id, tienda: TIENDA_DEL_MOCK.nombre, rol, enTorneo: true })
  if (usuario === CUENTA_DE_EJEMPLO.username) return { ...sinNada, jugador: true }
  if (usuario === 'antigua') return { ...sinNada, tiendas: [antigua('DUENO')] }
  if (usuario === 'martin') return { ...sinNada, tiendas: [antigua('JUEZ')] }
  // una tienda que se registró sola (B3): fuera del torneo
  if (usuario === 'dragon') return { ...sinNada, jugador: true, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'DUENO', enTorneo: false }] }
  if (usuario === 'mateo') {
    return { jugador: true, admin: true, tiendas: [antigua('DUENO'), { tiendaId: 3, tienda: 'Card Citadel', rol: 'JUEZ', enTorneo: true }] }
  }
  return { ...sinNada, admin: true }
}

/** Lo que devolvió cada login del mock, para GET /api/auth/sesion (por token). */
const sesionesDelMock = new Map<string, SesionRespuesta>()

function sesionDelMock(usuario: string, nombre: string | null = null, token = `token-de-${usuario}`,
                       modos = modosDelMock(usuario)): LoginRespuesta {
  sesionesDelMock.set(token, { usuario, nombre, modos })
  return { token, tipo: 'Bearer', expiraEn: new Date(Date.now() + 30 * 86_400_000).toISOString(), usuario, nombre, modos }
}

const sesionDeJugador = (): LoginRespuesta =>
  sesionDelMock(CUENTA_DE_EJEMPLO.username, CUENTA_DE_EJEMPLO.nombre, 'token-de-jugador')

export const ESTADISTICAS_DE_EJEMPLO: EstadisticasTienda = {
  eventosJugados: 3,
  eventosNoJugados: 1,
  jugadoresDistintos: 9,
  asistenciaPromedio: 6.3,
  asistenciaMaxima: 8,
  asistencia: [
    { eventoId: 7, semana: 3, dia: '2026-11-17', jugadores: 5, nuevos: 5 },
    { eventoId: 10, semana: 4, dia: '2026-11-24', jugadores: 8, nuevos: 3 },
    { eventoId: 12, semana: 5, dia: '2026-12-01', jugadores: 6, nuevos: 1 },
  ],
  habituales: [
    { jugador: { id: 1, nombre: NOMBRES[0] }, eventos: 3 },
    { jugador: { id: 2, nombre: NOMBRES[1] }, eventos: 3 },
    { jugador: { id: 3, nombre: NOMBRES[2] }, eventos: 2 },
  ],
}

/** Como el back: valida y devuelve los premios en el orden de la lista (sin guardarlos: el mock no tiene estado). */
function guardarPremiosMock(f: Evento, pedidos: { desde: number; hasta?: number | null; descripcion: string }[]) {
  if (f.estado === 'NO_JUGADA') return invalido('Un evento no jugado no tiene premios')
  const premios: Premio[] = pedidos.map((p, i) => ({ id: i + 1, desde: p.desde, hasta: p.hasta ?? p.desde, descripcion: p.descripcion.trim(), delJuez: false, jugador: null }))
  if (premios.some((p) => p.hasta! < p.desde!)) return invalido('El rango va del puesto más alto al más bajo')
  const repetido = premios.find((p, i) => premios.findIndex((q) => q.desde === p.desde && q.hasta === p.hasta) !== i)
  if (repetido) return invalido(`El premio del ${repetido.desde}° al ${repetido.hasta}° está repetido`)
  return HttpResponse.json(premios)
}

function handlersTienda(esperar: () => Promise<void> | undefined) {
  const prohibido = (detail: string) =>
    HttpResponse.json({ title: 'Sin permiso', status: 403, detail }, { status: 403 })
  const propias = () => EVENTOS.filter((f) => f.tiendaId === TIENDA_DEL_MOCK.id)
  return [
    http.get(url('/api/tienda/eventos'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(propias().map(eventoAdmin))
    }),
    http.delete(url('/api/tienda/eventos/:id'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = EVENTOS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe el evento ${params.id}`)
      if (f.tiendaId !== TIENDA_DEL_MOCK.id) return prohibido(`Ese evento es de ${f.tienda}, no de tu tienda`)
      if (f.semana !== null && f.semana < 3) return prohibido(`La semana ${f.semana} ya cerró: para borrar este evento hablá con el admin`)
      return new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/tienda/semanas/:numero/no-jugada'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const semana = Number(params.numero)
      if (propias().some((f) => f.semana === semana)) return invalido(`La semana ${semana} ya tiene un evento de ${TIENDA_DEL_MOCK.nombre}`)
      return HttpResponse.json(eventoAdmin({
        id: 96, tiendaId: TIENDA_DEL_MOCK.id, tienda: TIENDA_DEL_MOCK.nombre, semana, tipo: 'FECHA_LIGA', nombre: null, mejorDeSuizo: 3, mejorDeTop: 3, formato: null, pideLista: false, listaHasta: null, verMazo: false, dia: null, inicio: null,
        estado: 'NO_JUGADA', provisoria: false, cupo: null, topCut: null, rondasSuizas: null,
      }), { status: 201 })
    }),
    http.post(url('/api/tienda/eventos/:id/premios'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = EVENTOS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe el evento ${params.id}`)
      if (f.tiendaId !== TIENDA_DEL_MOCK.id) return prohibido(`Ese evento es de ${f.tienda}, no de tu tienda`)
      return guardarPremiosMock(f, ((await request.json()) as { premios: PremioTienda[] }).premios)
    }),
    // B12: el mock no guarda los premios del juez; devuelve la lista con el que se sumó
    http.post(url('/api/tienda/eventos/:id/premios/juez'), async ({ params, request }) => {
      await esperar()
      const f = EVENTOS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe el evento ${params.id}`)
      if (f.estado !== 'EN_CURSO') return invalido('Los premios del juez se suman o se sacan con el evento en curso')
      const p = (await request.json()) as PremioJuez
      return HttpResponse.json([{ id: 99, desde: p.desde, hasta: p.desde === null ? null : p.hasta ?? p.desde,
        descripcion: p.descripcion.trim(), delJuez: true, jugador: null }])
    }),
    http.delete(url('/api/tienda/eventos/:id/premios/juez/:premio'), async () => {
      await esperar()
      return HttpResponse.json([])
    }),
    http.get(url('/api/tienda/estadisticas'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(ESTADISTICAS_DE_EJEMPLO)
    }),
  ]
}

function handlersAdmin(esperar: () => Promise<void> | undefined) {
  return [
    http.post(url('/api/auth/login'), async ({ request }) => {
      await esperar()
      const { username, password } = (await request.json()) as { username: string; password: string }
      if (password === 'mala') {
        return HttpResponse.json({ title: 'No autorizado', status: 401, detail: 'Usuario o contraseña incorrectos' }, { status: 401 })
      }
      if (username === 'sinconfirmar') {
        return HttpResponse.json({
          title: 'Email sin confirmar', status: 403, codigo: 'EMAIL_SIN_CONFIRMAR', email: 'sin@mail.com',
          detail: 'Todavía no confirmaste tu email. Buscá el mail que te mandamos a sin@mail.com (fijate en spam) o pedí que te lo reenviemos.',
        }, { status: 403 })
      }
      if (username === CUENTA_DE_EJEMPLO.username || username === CUENTA_DE_EJEMPLO.email) return HttpResponse.json(sesionDeJugador())
      return HttpResponse.json(sesionDelMock(username))
    }),
    http.post(url('/api/auth/logout'), () => new HttpResponse(null, { status: 204 })),
    http.get(url('/api/auth/sesion'), async ({ request }) => {
      await esperar()
      const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? ''
      // al recargar la página el mock se olvida de los logins: el usuario sale del token ("token-de-<usuario>")
      const usuario = { 'token-de-jugador': CUENTA_DE_EJEMPLO.username, 'token-de-antigua': 'antigua',
        'token-de-martin': 'martin', 'token-de-mateo': 'mateo', 'token-de-dragon': 'dragon' }[token]
      const sesion = sesionesDelMock.get(token) ?? (usuario && { usuario, nombre: null, modos: modosDelMock(usuario) })
      // las sesiones que arman los tests a mano no pasaron por el login del mock: sin datos, el front no cambia nada
      return sesion ? HttpResponse.json(sesion) : noEncontrado('Sesión desconocida en el mock')
    }),
    ...handlersCuenta(esperar),
    http.delete(url('/api/admin/eventos/:id'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      return EVENTOS.some((x) => x.id === Number(params.id))
        ? new HttpResponse(null, { status: 204 })
        : noEncontrado(`No existe el evento ${params.id}`)
    }),
    http.post(url('/api/admin/eventos/:id/premios'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = EVENTOS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe el evento ${params.id}`)
      return guardarPremiosMock(f, ((await request.json()) as { premios: PremioTienda[] }).premios)
    }),
    http.post(url('/api/admin/semanas'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { numero } = (await request.json()) as { numero: number }
      if (EVENTOS.some((f) => f.semana === numero)) return invalido(`La semana ${numero} ya existe`)
      return HttpResponse.json({ id: 50 + numero, numero }, { status: 201 })
    }),
    http.delete(url('/api/admin/semanas/:numero'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const numero = Number(params.numero)
      if (EVENTOS.some((f) => f.semana === numero)) return invalido(`La semana ${numero} tiene eventos: primero hay que borrarlas`)
      return numero > 20 ? noEncontrado(`No existe la semana ${numero}`) : new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/admin/semanas/:numero/no-jugada'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const semana = Number(params.numero)
      const { tiendaId } = (await request.json()) as { tiendaId: number }
      const tienda = TIENDAS.find((t) => t.id === tiendaId)!
      if (EVENTOS.some((f) => f.semana === semana && f.tiendaId === tiendaId)) {
        return invalido(`La semana ${semana} ya tiene un evento de ${tienda.nombre}`)
      }
      return HttpResponse.json(eventoAdmin({
        id: 98, tiendaId, tienda: tienda.nombre, semana, tipo: 'FECHA_LIGA', nombre: null, mejorDeSuizo: 3, mejorDeTop: 3, formato: null, pideLista: false, listaHasta: null, verMazo: false, dia: null, inicio: null,
        estado: 'NO_JUGADA', provisoria: false, cupo: null, topCut: null, rondasSuizas: null,
      }), { status: 201 })
    }),
    http.get(url('/api/admin/jugadores/unidos'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(UNIDOS_DE_EJEMPLO)
    }),
    http.post(url('/api/admin/jugadores/merge'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { origenId, destinoId } = (await request.json()) as { origenId: number; destinoId: number }
      if (origenId === destinoId) return invalido('No se puede unir un jugador consigo mismo')
      return HttpResponse.json({ id: origenId, nombre: NOMBRES[origenId - 1], unidoAId: destinoId })
    }),
    http.get(url('/api/admin/usuarios'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(USUARIOS_DE_EJEMPLO)
    }),
    http.post(url('/api/admin/usuarios/:id/clave'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const u = USUARIOS_DE_EJEMPLO.find((x) => x.id === Number(params.id))
      return u ? HttpResponse.json(u) : noEncontrado(`No existe el usuario ${params.id}`)
    }),
    http.post(url('/api/admin/usuarios/:id/:accion'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const u = USUARIOS_DE_EJEMPLO.find((x) => x.id === Number(params.id))
      if (!u) return noEncontrado(`No existe el usuario ${params.id}`)
      if (params.accion === 'activar') return HttpResponse.json({ ...u, activo: true })
      if (params.accion !== 'desactivar') return noEncontrado('No existe')
      return HttpResponse.json({ ...u, activo: false })
    }),
    http.delete(url('/api/admin/usuarios/:id'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      return USUARIOS_DE_EJEMPLO.some((x) => x.id === Number(params.id))
        ? new HttpResponse(null, { status: 204 })
        : noEncontrado(`No existe el usuario ${params.id}`)
    }),
    ...handlersTienda(esperar),
    http.post(url('/api/admin/jugadores/:id/separar'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const id = Number(params.id)
      return HttpResponse.json({ id, nombre: NOMBRES[id - 1], unidoAId: null })
    }),
  ]
}

// ---------------------------------------------------------- cuenta de jugador

function handlersCuenta(esperar: () => Promise<void> | undefined) {
  const linkMalo = (detail: string) => invalido(detail)
  return [
    http.post(url('/api/auth/google'), async ({ request }) => {
      await esperar()
      const { credencial } = (await request.json()) as { credencial: string }
      if (credencial === 'google-existente') return HttpResponse.json({ sesion: sesionDeJugador(), registro: null })
      if (credencial === 'google-nuevo') {
        return HttpResponse.json({ sesion: null, registro: { permiso: 'permiso-google', email: 'nueva@gmail.com', nombreSugerido: 'Nueva Persona' } })
      }
      return HttpResponse.json({ title: 'No autorizado', status: 401, detail: 'No pudimos verificar tu cuenta de Google. Probá de nuevo.' }, { status: 401 })
    }),
    http.post(url('/api/auth/google/completar'), async ({ request }) => {
      await esperar()
      const { permiso, nombre, username } = (await request.json()) as { permiso: string; nombre: string; username: string }
      if (permiso !== 'permiso-google') return invalido('Pasaron más de 15 minutos. Volvé a tocar "Entrar con Google".')
      if (username.toLowerCase() === CUENTA_DE_EJEMPLO.username) return invalido(`El usuario ${username} ya está en uso. Probá con otro.`)
      const jugador: Modos = { jugador: true, admin: false, tiendas: [] }
      return HttpResponse.json(sesionDelMock(username, nombre, `token-de-${username}`, jugador), { status: 201 })
    }),
    http.post(url('/api/cuenta/registro'), async ({ request }) => {
      await esperar()
      const nueva = (await request.json()) as NuevaCuenta
      if (nueva.username.toLowerCase() === CUENTA_DE_EJEMPLO.username) {
        return invalido(`El usuario ${nueva.username} ya está en uso. Probá con otro.`)
      }
      if (nueva.email.toLowerCase() === CUENTA_DE_EJEMPLO.email) {
        return invalido('Ya hay una cuenta con ese email. Entrá con él o recuperá la contraseña.')
      }
      return HttpResponse.json({ email: nueva.email.toLowerCase() }, { status: 201 })
    }),
    http.post(url('/api/cuenta/confirmar'), async ({ request }) => {
      await esperar()
      const { codigo } = (await request.json()) as { codigo: string }
      return codigo === CODIGO_VALIDO ? HttpResponse.json(sesionDeJugador())
        : linkMalo('El link para confirmar no sirve: ya se usó, venció o pediste otro más nuevo. Si ya confirmaste, entrá con tu usuario; si no, pedí que te lo reenviemos.')
    }),
    http.post(url('/api/cuenta/reenviar-confirmacion'), async () => {
      await esperar()
      return new HttpResponse(null, { status: 202 })
    }),
    http.post(url('/api/cuenta/olvide-clave'), async () => {
      await esperar()
      return new HttpResponse(null, { status: 202 })
    }),
    http.post(url('/api/cuenta/nueva-clave'), async ({ request }) => {
      await esperar()
      const { codigo } = (await request.json()) as { codigo: string }
      return codigo === CODIGO_VALIDO ? HttpResponse.json(sesionDeJugador())
        : linkMalo('El link para cambiar la contraseña no sirve: ya se usó, venció o pediste otro más nuevo. Pedí uno nuevo.')
    }),
    http.get(url('/api/cuenta'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(CUENTA_DE_EJEMPLO)
    }),
    http.post(url('/api/cuenta/clave'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { actual } = (await request.json()) as { actual: string }
      return actual === 'mala' ? invalido('La contraseña actual no es correcta') : HttpResponse.json(sesionDeJugador())
    }),
  ]
}
