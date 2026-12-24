// Back simulado: lo usan el modo mock de desarrollo y los tests.

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type {
  Cuenta, MisDatos, Privacidad, EstadisticasTienda, Evento, EventoAdmin, EventoDelAdmin, DatosDelAdmin, DatosEvento, EventoDeTienda, CuentaJugadorDetalle, LoginRespuesta, Modos, NuevaCuenta,
  Premio, PremioJuez, PremioTienda, SesionRespuesta,
} from '../api/tipos'
import { detalleDeEvento, ENTRETIENDA, EVENTOS, NOMBRES, TABLA_GENERAL } from './datos'
import { buscarJugadores, caraACara, existeJugador, partidosDe, perfilDe } from './jugadores'
import { handlersEquipo } from './equipo'
import { handlersLigas } from './ligas'
import { handlersPedidos } from './pedidos'
import { handlersInscripcion, SIN_CUENTA } from './inscripcion'
import { handlersMesa } from './mesa'
import { handlersRondas } from './rondas'
import { esDelTop, TIPOS_EVENTO } from '../torneo/evento'
import { normalizar } from '../ui/formato'

export const url = (ruta: string) => API_URL + ruta

const noEncontrado = (detail: string) =>
  HttpResponse.json({ type: 'about:blank', title: 'No encontrado', status: 404, detail }, { status: 404 })

/** @param espera simula la latencia del back (0 en los tests). */
export function crearHandlers(espera = 0) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  return [
    http.get(url('/api/tablas/general'), async () => {
      await esperar()
      return HttpResponse.json(TABLA_GENERAL)
    }),
    http.get(url('/api/entretiendas'), async () => {
      await esperar()
      return HttpResponse.json([ENTRETIENDA])
    }),
    http.get(url('/api/entretiendas/:id/tabla'), async ({ params }) => {
      await esperar()
      return Number(params.id) === ENTRETIENDA.id ? HttpResponse.json(TABLA_GENERAL) : noEncontrado(`No existe el Entretienda ${params.id}`)
    }),
    http.get(url('/api/eventos'), async ({ request }) => {
      await esperar()
      const q = new URL(request.url).searchParams
      const tienda = q.get('tienda'), estado = q.get('estado'), buscar = normalizar(q.get('buscar') ?? '')
      return HttpResponse.json(EVENTOS.filter((f) => (!tienda || f.tiendaId === Number(tienda)) && (!estado || f.estado === estado)
        && buscar.split(/\s+/).every((p: string) => normalizar(`${f.nombre} ${f.tienda} ${TIPOS_EVENTO[f.tipo]}`).includes(p))))
    }),
    http.get(url('/api/eventos/:id'), async ({ params }) => {
      await esperar()
      const detalle = detalleDeEvento(Number(params.id))
      if (!detalle) return noEncontrado(`No existe el evento ${params.id}`)
      return HttpResponse.json({ ...detalle, rondas: detalle.rondas.map((r) => (r.ronda === detalle.rondaActual || esDelTop(r) ? r : { ...r, partidos: [] })) })
    }),
    http.get(url('/api/eventos/:id/rondas'), async ({ params, request }) => {
      await esperar()
      const q = new URL(request.url).searchParams, ronda = Number(q.get('ronda')), jugador = Number(q.get('jugador'))
      return HttpResponse.json(detalleDeEvento(Number(params.id))!.rondas.filter((r) => !ronda || r.ronda === ronda)
        .map((r) => ({ ...r, partidos: r.partidos.filter((p) => !jugador || p.jugadorA.id === jugador || p.jugadorB?.id === jugador) })))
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
    id: f.id, tiendaId: f.tiendaId, tienda: f.tienda, tipo: f.tipo, nombre: f.nombre, mejorDeSuizo: f.mejorDeSuizo, mejorDeTop: f.mejorDeTop, formato: f.formato, pideLista: f.pideLista, listaHasta: f.listaHasta, verMazo: f.verMazo, dia: f.dia, inicio: f.inicio,
    estado: f.estado, definitiva: !f.provisoria, cargadaPor: 'admin', cupo: f.cupo, topCut: f.topCut, rondasSuizas: f.rondasSuizas, corte: null, publicado: true, direccion: null, pasesDestino: null,
  }
}

/** Los eventos sin terminar, como los ve el admin. */
const delAdmin: EventoDelAdmin[] = EVENTOS.filter((e) => e.estado !== 'TERMINADA')
  .map((e) => ({ ...eventoAdmin(e), anotados: 5, ronda: e.estado === 'EN_CURSO' ? '2' : null, ligaId: null, pasesExtra: 0, pasesMotivo: null, cupos: 0, jueces: [] }))

const cambiosDelAdmin = ({ pases, jueces, ...d }: DatosEvento & DatosDelAdmin) => ({
  ...d, tienda: EVENTOS.find((e) => e.tiendaId === d.tiendaId)?.tienda ?? '', dia: d.inicio.slice(0, 10), inicio: `${d.inicio}:00-03:00`,
  pasesDestino: pases.destino, pasesExtra: pases.extra, pasesMotivo: pases.motivo, cupos: 1 + pases.extra,
  jueces: jueces.map((usuarioId) => ({ id: usuarioId, eventoId: 94, evento: d.nombre, tienda: '', direccion: null, inicio: d.inicio, usuarioId, juez: 'martin', aceptado: false })),
})

/** Las cuentas como las ve el admin: la primera tiene una sanción y un historial sumado. */
function cuentaDeEjemplo(id: number): CuentaJugadorDetalle {
  const nombre = NOMBRES[id - 1]
  const username = nombre.split(' ')[0].toLowerCase()
  return {
    jugadorId: id, nombre, username, email: `${username}@mail.com`, creadoEn: '2026-11-20T15:00:00Z',
    sanciones: id === 1 ? [{ id: 1, texto: 'Advertencia', motivo: 'Llegó tarde a la mesa.', evento: 'Semana 1', ronda: 1, dia: '2026-08-04' }] : [],
    jugados: perfilDe(id)!.historial.map((h) => ({ eventoId: h.eventoId, evento: h.nombre, dia: h.dia, puesto: h.posicion })),
    sumados: id === 1 ? [{ jugadorId: 16, nombre: NOMBRES[15], tiendas: ['Antigua'], eventos: 2, desde: null, hasta: null }] : [],
  }
}

/** La cuenta del jugador del mock ("juanp"). */
export const CUENTA_DE_EJEMPLO: Cuenta = { id: 30, username: 'juanp', nombre: 'Juan Pérez', email: 'juan@mail.com', jugadorId: 1,
  conGoogle: false, tieneClave: true, emailNuevo: null, provincia: null, tiendaId: null, foto: null,
  privacidad: { resultados: true, rivales: true, lugar: true } }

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
  const antigua = (rol: 'DUENO' | 'JUEZ') => ({ tiendaId: TIENDA_DEL_MOCK.id, tienda: TIENDA_DEL_MOCK.nombre, rol })
  if (usuario === CUENTA_DE_EJEMPLO.username) return { ...sinNada, jugador: true }
  if (usuario === 'antigua') return { ...sinNada, tiendas: [antigua('DUENO')] }
  if (usuario === 'martin') return { ...sinNada, tiendas: [antigua('JUEZ')] }
  // una tienda que se registró sola (B3)
  if (usuario === 'dragon') return { ...sinNada, jugador: true, tiendas: [{ ...TIENDA_NUEVA_DEL_MOCK, rol: 'DUENO' }] }
  if (usuario === 'mateo') {
    return { jugador: true, admin: true, tiendas: [antigua('DUENO'), { tiendaId: 3, tienda: 'Card Citadel', rol: 'JUEZ' }] }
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
  jugadoresDistintos: 9,
  asistenciaPromedio: 6.3,
  asistenciaMaxima: 8,
  asistencia: [
    { eventoId: 7, nombre: 'Semana 3', dia: '2026-11-17', jugadores: 5, nuevos: 5 },
    { eventoId: 10, nombre: 'Semana 4', dia: '2026-11-24', jugadores: 8, nuevos: 3 },
    { eventoId: 12, nombre: 'Semana 5', dia: '2026-12-01', jugadores: 6, nuevos: 1 },
  ],
  habituales: [
    { jugador: { id: 1, nombre: NOMBRES[0] }, eventos: 3 },
    { jugador: { id: 2, nombre: NOMBRES[1] }, eventos: 3 },
    { jugador: { id: 3, nombre: NOMBRES[2] }, eventos: 2 },
  ],
}

/** Como el back: valida y devuelve los premios en el orden de la lista (sin guardarlos: el mock no tiene estado). */
function guardarPremiosMock(pedidos: { desde: number; hasta?: number | null; descripcion: string }[]) {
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
      const terminados = new URL(request.url).searchParams.get('terminados')
      return sinToken(request) ?? HttpResponse.json(propias().filter((f) => !terminados || (f.estado === 'TERMINADA') === (terminados === 'true')).map((f): EventoDeTienda => ({
        ...eventoAdmin(f), anotados: 5, ronda: f.estado === 'EN_CURSO' ? '1' : null, jugaron: 5, campeon: f.estado === 'TERMINADA' ? NOMBRES[0] : null })))
    }),
    http.get(url('/api/tienda/eventos/:id/premios'), () => HttpResponse.json([])),
    http.post(url('/api/tienda/eventos/:id/premios'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = EVENTOS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe el evento ${params.id}`)
      if (f.tiendaId !== TIENDA_DEL_MOCK.id) return prohibido(`Ese evento es de ${f.tienda}, no de tu tienda`)
      return guardarPremiosMock(((await request.json()) as { premios: PremioTienda[] }).premios)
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
    http.get(url('/api/admin/eventos'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(delAdmin)
    }),
    http.post(url('/api/admin/eventos'), async ({ request }) => {
      await esperar()
      const nuevo = { ...delAdmin[0], id: 94, anotados: 0, ...cambiosDelAdmin((await request.json()) as DatosEvento & DatosDelAdmin) }
      delAdmin.push(nuevo)
      return HttpResponse.json(nuevo, { status: 201 })
    }),
    http.put(url('/api/admin/eventos/:id'), async ({ params, request }) => {
      await esperar()
      const e = delAdmin.find((x) => x.id === Number(params.id))
      if (!e) return noEncontrado(`No existe el evento ${params.id}`)
      return HttpResponse.json(Object.assign(e, cambiosDelAdmin((await request.json()) as DatosEvento & DatosDelAdmin)))
    }),
    http.get(url('/api/admin/eventos/:id/premios'), () => HttpResponse.json([])),
    http.delete(url('/api/admin/eventos/:id'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const i = delAdmin.findIndex((x) => x.id === Number(params.id))
      if (i < 0) return noEncontrado(`No existe el evento ${params.id}`)
      delAdmin.splice(i, 1)
      return new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/admin/eventos/:id/premios'), async ({ params, request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const f = EVENTOS.find((x) => x.id === Number(params.id))
      if (!f) return noEncontrado(`No existe el evento ${params.id}`)
      return guardarPremiosMock(((await request.json()) as { premios: PremioTienda[] }).premios)
    }),
    http.get(url('/api/admin/jugadores'), async ({ request }) => {
      await esperar()
      return sinToken(request) ?? HttpResponse.json(NOMBRES.slice(0, 15).map((_, i) => {
        const { jugadorId, nombre, username, email, sanciones } = cuentaDeEjemplo(i + 1)
        return { jugadorId, nombre, username, email, sanciones: sanciones.length }
      }))
    }),
    http.get(url('/api/admin/jugadores/sin-cuenta'), () => HttpResponse.json(SIN_CUENTA)),
    http.get(url('/api/admin/jugadores/:id'), async ({ params }) => {
      await esperar()
      return HttpResponse.json(cuentaDeEjemplo(Number(params.id)))
    }),
    http.get(url('/api/admin/usuarios'), () => HttpResponse.json([
      { id: 1, username: 'mara', email: 'mara@mail.com', rol: 'DUENO', tiendaId: 2, tienda: 'Antigua' },
      { id: 4, username: 'martin', email: 'martin@mail.com', rol: 'JUEZ', tiendaId: 2, tienda: 'Antigua' },
      { id: 5, username: 'sofia', email: 'sofia@mail.com', rol: 'JUEZ', tiendaId: 3, tienda: 'Card Citadel' },
    ])),
    http.post(url('/api/admin/jugadores/merge'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { origenId, destinoId } = (await request.json()) as { origenId: number; destinoId: number }
      if (origenId === destinoId) return invalido('No se puede unir un jugador consigo mismo')
      return HttpResponse.json({ id: origenId, nombre: NOMBRES[origenId - 1], unidoAId: destinoId })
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
    http.put(url('/api/cuenta'), async ({ request }) => {
      const { email, clave, ...datos } = (await request.json()) as MisDatos
      if (email !== CUENTA_DE_EJEMPLO.email && !clave) return HttpResponse.json({ title: 'Dato inválido', status: 400, detail: 'La contraseña actual no es correcta' }, { status: 400 })
      return HttpResponse.json({ ...CUENTA_DE_EJEMPLO, ...datos, emailNuevo: email === CUENTA_DE_EJEMPLO.email ? null : email })
    }),
    http.post(url('/api/cuenta/foto'), () => HttpResponse.json({ ...CUENTA_DE_EJEMPLO, foto: '/api/jugadores/1/foto?v=1' })),
    http.delete(url('/api/cuenta/foto'), () => HttpResponse.json(CUENTA_DE_EJEMPLO)),
    http.put(url('/api/cuenta/privacidad'), async ({ request }) =>
      HttpResponse.json({ ...CUENTA_DE_EJEMPLO, privacidad: (await request.json()) as Privacidad })),
    http.delete(url('/api/cuenta'), () => new HttpResponse(null, { status: 204 })),
    http.post(url('/api/cuenta/clave'), async ({ request }) => {
      await esperar()
      const falta = sinToken(request)
      if (falta) return falta
      const { actual } = (await request.json()) as { actual: string }
      return actual === 'mala' ? invalido('La contraseña actual no es correcta') : HttpResponse.json(sesionDeJugador())
    }),
  ]
}
