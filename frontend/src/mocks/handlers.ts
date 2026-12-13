// Back simulado: lo usan el modo mock de desarrollo y los tests.

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type {
  Cuenta, EstadisticasTienda, EstadoFecha, Fecha, FechaAdmin, Jueces, JugadorUnido, LoginRespuesta, NuevaCuenta,
  NuevoUsuario, Premio, UsuarioPanel,
} from '../api/tipos'
import { detalleDeFecha, FECHAS, NOMBRES, TABLA_GENERAL, TABLAS_TIENDA, TIENDAS } from './datos'
import { buscarJugadores, caraACara, existeJugador, partidosDe, perfilDe } from './jugadores'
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
    http.get(url('/api/fechas'), async ({ request }) => {
      await esperar()
      const q = new URL(request.url).searchParams
      const tienda = q.get('tienda'), semana = q.get('semana'), estado = q.get('estado') as EstadoFecha | null
      return HttpResponse.json(FECHAS.filter((f) =>
        (!tienda || f.tiendaId === Number(tienda)) && (!semana || f.semana === Number(semana)) && (!estado || f.estado === estado)))
    }),
    http.get(url('/api/fechas/:id'), async ({ params }) => {
      await esperar()
      const detalle = detalleDeFecha(Number(params.id))
      return detalle ? HttpResponse.json(detalle) : noEncontrado(`No existe la fecha ${params.id}`)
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
        fecha: q.get('fecha') ? Number(q.get('fecha')) : undefined,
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

function fechaAdmin(f: Fecha): FechaAdmin {
  return {
    id: f.id, tiendaId: f.tiendaId, tienda: f.tienda, semana: f.semana, dia: f.dia, inicio: f.inicio,
    estado: f.estado, definitiva: !f.provisoria, cargadaPor: 'admin', cupo: f.cupo, topCut: f.topCut, rondasSuizas: f.rondasSuizas, corte: null,
  }
}

export const UNIDOS_DE_EJEMPLO: JugadorUnido[] = [
  { id: 16, nombre: NOMBRES[15], principal: { id: 1, nombre: NOMBRES[0] } },
]

export const USUARIOS_DE_EJEMPLO: UsuarioPanel[] = [
  { id: 2, username: 'antigua', rol: 'TIENDA', nombre: null, tiendaId: 2, tienda: 'Antigua', activo: true, juezActivo: false },
  { id: 4, username: 'martin', rol: 'JUEZ', nombre: 'Martín López', tiendaId: 2, tienda: 'Antigua', activo: true, juezActivo: true },
  { id: 5, username: 'sofia', rol: 'JUEZ', nombre: 'Sofía Pérez', tiendaId: 2, tienda: 'Antigua', activo: true, juezActivo: false },
  { id: 3, username: 'citadel', rol: 'TIENDA', nombre: null, tiendaId: 3, tienda: 'Card Citadel', activo: true, juezActivo: false },
]

/** Los jueces de la tienda del mock (Antigua). */
export const JUECES_DE_EJEMPLO: Jueces = {
  juezActivoId: 4,
  jueces: [
    { id: 4, username: 'martin', nombre: 'Martín López', activo: true },
    { id: 5, username: 'sofia', nombre: 'Sofía Pérez', activo: true },
  ],
}

/** La cuenta del jugador del mock ("juanp"). */
export const CUENTA_DE_EJEMPLO: Cuenta = { id: 30, username: 'juanp', nombre: 'Juan Pérez', email: 'juan@mail.com', jugadorId: 1,
  conGoogle: false, tieneClave: true }

/** Los links de los mails del mock: este código sirve; cualquier otro, no. */
export const CODIGO_VALIDO = 'codigo-bueno'

const sesionDeJugador = (): LoginRespuesta => ({
  token: 'token-de-jugador', tipo: 'Bearer', expiraEn: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  rol: 'JUGADOR', usuario: CUENTA_DE_EJEMPLO.username, nombre: CUENTA_DE_EJEMPLO.nombre, tienda: null,
})

/**
 * En el mock, "antigua" es la tienda y "martin" su juez; "juanp" (o juan@mail.com) un jugador y
 * "sinconfirmar" un jugador que no confirmó el email; cualquier otro, admin.
 */
export const TIENDA_DEL_MOCK = { id: 2, nombre: 'Antigua' }

export const ESTADISTICAS_DE_EJEMPLO: EstadisticasTienda = {
  fechasJugadas: 3,
  fechasNoJugadas: 1,
  jugadoresDistintos: 9,
  asistenciaPromedio: 6.3,
  asistenciaMaxima: 8,
  asistencia: [
    { fechaId: 7, semana: 3, dia: '2026-11-17', jugadores: 5, nuevos: 5 },
    { fechaId: 10, semana: 4, dia: '2026-11-24', jugadores: 8, nuevos: 3 },
    { fechaId: 12, semana: 5, dia: '2026-12-01', jugadores: 6, nuevos: 1 },
  ],
  habituales: [
    { jugador: { id: 1, nombre: NOMBRES[0] }, fechas: 3 },
    { jugador: { id: 2, nombre: NOMBRES[1] }, fechas: 3 },
    { jugador: { id: 3, nombre: NOMBRES[2] }, fechas: 2 },
  ],
}

/** Como el back: valida y devuelve los premios ordenados (sin guardarlos: el mock no tiene estado). */
function guardarPremiosMock(f: Fecha, premios: Premio[]) {
  if (f.estado === 'NO_JUGADA') return invalido('Una fecha no jugada no tiene premios')
  const repetido = premios.find((p, i) => premios.findIndex((q) => q.posicion === p.posicion) !== i)
  if (repetido) return invalido(`El puesto ${repetido.posicion} está repetido`)
  return HttpResponse.json([...premios]
    .sort((a, b) => a.posicion - b.posicion)
    .map((p) => ({ posicion: p.posicion, descripcion: p.descripcion.trim() })))
}

function handlersTienda(esperar: () => Promise<void> | undefined) {
  const prohibido = (detail: string) =>
    HttpResponse.json({ title: 'Sin permiso', status: 403, detail }, { status: 403 })
  const propias = () => FECHAS.filter((f) => f.tiendaId === TIENDA_DEL_MOCK.id)
  return [
    http.get(url('/api/tienda/fechas'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(propias().map(fechaAdmin))
    }),
    http.delete(url('/api/tienda/fechas/:id'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = FECHAS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe la fecha ${params.id}`)
      if (f.tiendaId !== TIENDA_DEL_MOCK.id) return prohibido(`Esa fecha es de ${f.tienda}, no de tu tienda`)
      if (f.semana < 3) return prohibido(`La semana ${f.semana} ya cerró: para borrar esta fecha hablá con el admin`)
      return new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/tienda/semanas/:numero/no-jugada'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const semana = Number(params.numero)
      if (propias().some((f) => f.semana === semana)) return invalido(`La semana ${semana} ya tiene una fecha de ${TIENDA_DEL_MOCK.nombre}`)
      return HttpResponse.json(fechaAdmin({
        id: 96, tiendaId: TIENDA_DEL_MOCK.id, tienda: TIENDA_DEL_MOCK.nombre, semana, dia: null, inicio: null,
        estado: 'NO_JUGADA', provisoria: false, cupo: null, topCut: null, rondasSuizas: null,
      }), { status: 201 })
    }),
    http.post(url('/api/tienda/fechas/:id/premios'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = FECHAS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe la fecha ${params.id}`)
      if (f.tiendaId !== TIENDA_DEL_MOCK.id) return prohibido(`Esa fecha es de ${f.tienda}, no de tu tienda`)
      return guardarPremiosMock(f, ((await request.json()) as { premios: Premio[] }).premios)
    }),
    http.get(url('/api/tienda/estadisticas'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(ESTADISTICAS_DE_EJEMPLO)
    }),
    http.get(url('/api/tienda/jueces'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(JUECES_DE_EJEMPLO)
    }),
    http.post(url('/api/tienda/juez'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { juezId } = (await request.json()) as { juezId: number | null }
      if (juezId !== null && !JUECES_DE_EJEMPLO.jueces.some((j) => j.id === juezId)) {
        return invalido('Ese juez no es de tu tienda')
      }
      return HttpResponse.json({ ...JUECES_DE_EJEMPLO, juezActivoId: juezId })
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
      const rol = username === 'antigua' ? 'TIENDA' : username === 'martin' ? 'JUEZ' : 'ADMIN'
      return HttpResponse.json({
        token: 'token-de-ejemplo', tipo: 'Bearer', expiraEn: new Date(Date.now() + 12 * 3_600_000).toISOString(),
        rol, tienda: rol === 'ADMIN' ? null : TIENDA_DEL_MOCK,
      })
    }),
    http.post(url('/api/auth/logout'), () => new HttpResponse(null, { status: 204 })),
    ...handlersCuenta(esperar),
    http.delete(url('/api/admin/fechas/:id'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      return FECHAS.some((x) => x.id === Number(params.id))
        ? new HttpResponse(null, { status: 204 })
        : noEncontrado(`No existe la fecha ${params.id}`)
    }),
    http.post(url('/api/admin/fechas/:id/premios'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = FECHAS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe la fecha ${params.id}`)
      return guardarPremiosMock(f, ((await request.json()) as { premios: Premio[] }).premios)
    }),
    http.post(url('/api/admin/semanas'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { numero } = (await request.json()) as { numero: number }
      if (FECHAS.some((f) => f.semana === numero)) return invalido(`La semana ${numero} ya existe`)
      return HttpResponse.json({ id: 50 + numero, numero }, { status: 201 })
    }),
    http.delete(url('/api/admin/semanas/:numero'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const numero = Number(params.numero)
      if (FECHAS.some((f) => f.semana === numero)) return invalido(`La semana ${numero} tiene fechas: primero hay que borrarlas`)
      return numero > 20 ? noEncontrado(`No existe la semana ${numero}`) : new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/admin/semanas/:numero/no-jugada'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const semana = Number(params.numero)
      const { tiendaId } = (await request.json()) as { tiendaId: number }
      const tienda = TIENDAS.find((t) => t.id === tiendaId)!
      if (FECHAS.some((f) => f.semana === semana && f.tiendaId === tiendaId)) {
        return invalido(`La semana ${semana} ya tiene una fecha de ${tienda.nombre}`)
      }
      return HttpResponse.json(fechaAdmin({
        id: 98, tiendaId, tienda: tienda.nombre, semana, dia: null, inicio: null,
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
    http.post(url('/api/admin/usuarios'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { rol, username, nombre, tiendaId } = (await request.json()) as NuevoUsuario
      if (USUARIOS_DE_EJEMPLO.some((u) => u.username === username)) return invalido(`Ya existe un usuario ${username}`)
      const tienda = TIENDAS.find((t) => t.id === tiendaId)!
      if (rol === 'TIENDA' && USUARIOS_DE_EJEMPLO.some((u) => u.rol === 'TIENDA' && u.tiendaId === tiendaId)) {
        return invalido(`${tienda.nombre} ya tiene su usuario de tienda`)
      }
      const primerJuez = rol === 'JUEZ' && !USUARIOS_DE_EJEMPLO.some((u) => u.tiendaId === tiendaId && u.juezActivo)
      const nuevo: UsuarioPanel = {
        id: 50, username, rol, nombre: rol === 'JUEZ' ? nombre ?? null : null, tiendaId, tienda: tienda.nombre,
        activo: true, juezActivo: primerJuez,
      }
      return HttpResponse.json(nuevo, { status: 201 })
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
      if (u.juezActivo && !new URL(request.url).searchParams.get('reemplazo')) {
        return invalido(`${u.nombre} es el juez activo de ${u.tienda}: elegí quién queda como juez`)
      }
      return HttpResponse.json({ ...u, activo: false, juezActivo: false })
    }),
    http.delete(url('/api/admin/usuarios/:id'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const u = USUARIOS_DE_EJEMPLO.find((x) => x.id === Number(params.id))
      if (u?.juezActivo && !new URL(request.url).searchParams.get('reemplazo')) {
        return invalido(`${u.nombre} es el juez activo de ${u.tienda}: elegí quién queda como juez`)
      }
      return new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/admin/tiendas/:tiendaId/juez'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { juezId } = (await request.json()) as { juezId: number | null }
      return HttpResponse.json({ ...JUECES_DE_EJEMPLO, juezActivoId: juezId })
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
      return HttpResponse.json({ ...sesionDeJugador(), usuario: username, nombre }, { status: 201 })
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
