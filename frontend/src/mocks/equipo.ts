// Back simulado del equipo de una tienda (B2): el equipo de Antigua, sus invitaciones, las que recibió juanp
// y las del admin. Guarda estado entre pedidos; los tests lo vuelven a cero con reiniciarEquipo().

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type { EquipoTienda, InvitacionEquipo, JuezEvento, MiembroEquipo, NuevaInvitacion, RolTienda, SesionRespuesta } from '../api/tipos'

const url = (ruta: string) => API_URL + ruta
const ANTIGUA = { tiendaId: 2, tienda: 'Antigua' }

/** El rol en Antigua de cada token del mock (el resto, dueño). */
const ROL_POR_TOKEN: Record<string, RolTienda> = {
  'token-de-martin': 'JUEZ', 'token-de-juez': 'JUEZ', 'token-de-organizador': 'ORGANIZADOR',
}
/** Las cuentas que existen, para invitar: por usuario o por mail. Las que no tienen mail no se pueden invitar. */
const CUENTAS = [
  { username: 'juanp', email: 'juan@mail.com', nombre: 'Juan Pérez' },
  { username: 'lucia', email: 'lucia@mail.com', nombre: 'Lucía Díaz' },
  { username: 'antigua', email: null, nombre: null },
]

interface Estado { miembros: MiembroEquipo[]; invitaciones: InvitacionEquipo[]; jueces: JuezEvento[]; siguiente: number }
let estado: Estado

export function reiniciarEquipo() {
  estado = {
    siguiente: 100,
    miembros: [
      { id: 1, usuarioId: 2, username: 'antigua', nombre: null, rol: 'DUENO', yo: false },
      { id: 2, usuarioId: 4, username: 'martin', nombre: 'Martín López', rol: 'JUEZ', yo: false },
      { id: 3, usuarioId: 5, username: 'sofia', nombre: 'Sofía Pérez', rol: 'JUEZ', yo: false },
    ],
    invitaciones: [
      { id: 10, ...ANTIGUA, username: 'tomas', nombre: 'Tomás Ruiz', rol: 'ORGANIZADOR', invitadoPor: 'antigua', creadoEn: '2026-12-10T10:00:00Z' },
      { id: 11, tiendaId: 3, tienda: 'Card Citadel', username: 'juanp', nombre: 'Juan Pérez', rol: 'JUEZ', invitadoPor: 'citadel', creadoEn: '2026-12-11T10:00:00Z' },
    ],
    // B15: asignaciones del admin; la de juanp (la cuenta del mock) está pendiente
    jueces: [
      { id: 20, eventoId: 1, evento: null, tienda: 'Antigua', inicio: '2026-12-20T22:00:00Z', juez: 'Juan Pérez', aceptado: false },
    ],
  }
}
reiniciarEquipo()

const invalido = (detail: string) => HttpResponse.json({ title: 'Dato inválido', status: 400, detail }, { status: 400 })
const prohibido = (detail: string) => HttpResponse.json({ title: 'Sin permiso', status: 403, detail }, { status: 403 })
const noEncontrado = (detail: string) => HttpResponse.json({ title: 'No encontrado', status: 404, detail }, { status: 404 })
const token = (request: Request) => request.headers.get('Authorization')?.replace('Bearer ', '') ?? ''
const miRol = (request: Request): RolTienda => ROL_POR_TOKEN[token(request)] ?? 'DUENO'
const dueno = (request: Request) => miRol(request) === 'DUENO' ? null : prohibido('El equipo de Antigua lo arma su dueño.')

/** Como el back: una cuenta con mail, que no está en el equipo ni tiene otra invitación de esa tienda. */
function invitar(tienda: { tiendaId: number; tienda: string }, { usuario, rol }: NuevaInvitacion, invitadoPor: string) {
  const buscado = usuario.trim().toLowerCase()
  const cuenta = CUENTAS.find((c) => c.username === buscado || c.email === buscado)
  if (!cuenta) return invalido('No hay ninguna cuenta con ese mail o usuario. Pedile que se registre primero.')
  if (!cuenta.email) return invalido(`${cuenta.username} no tiene mail: pedile que se registre con su mail.`)
  if (tienda.tiendaId === ANTIGUA.tiendaId && estado.miembros.some((m) => m.username === cuenta.username)) {
    return invalido(`${cuenta.username} ya está en el equipo de ${tienda.tienda}.`)
  }
  if (estado.invitaciones.some((i) => i.tiendaId === tienda.tiendaId && i.username === cuenta.username)) {
    return invalido(`${cuenta.username} ya tiene una invitación pendiente: si te equivocaste de rol, cancelala y mandá otra.`)
  }
  const nueva: InvitacionEquipo = { id: estado.siguiente++, ...tienda, username: cuenta.username, nombre: cuenta.nombre, rol,
    invitadoPor, creadoEn: new Date().toISOString() }
  estado.invitaciones.push(nueva)
  return HttpResponse.json(nueva, { status: 201 })
}

function sinDueno(m: MiembroEquipo, rolNuevo: RolTienda | null) {
  const quedanDuenos = estado.miembros.filter((x) => x.rol === 'DUENO' && x.id !== m.id).length
  return m.rol === 'DUENO' && rolNuevo !== 'DUENO' && quedanDuenos === 0
    ? invalido(`${m.nombre ?? m.username} es el único dueño de Antigua: primero sumá a otro dueño.`)
    : null
}

export function handlersEquipo(espera: number) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  return [
    http.get(url('/api/tienda/equipo'), async ({ request }) => {
      await esperar()
      const rol = miRol(request)
      // quien mira es el primero del equipo con su rol (en el mock, "antigua" o "martin")
      const yo = estado.miembros.find((m) => m.rol === rol)?.id
      const equipo: EquipoTienda = {
        ...ANTIGUA, miRol: rol,
        miembros: estado.miembros.map((m) => ({ ...m, yo: m.id === yo })),
        invitaciones: estado.invitaciones.filter((i) => i.tiendaId === ANTIGUA.tiendaId),
      }
      return HttpResponse.json(equipo)
    }),
    http.post(url('/api/tienda/equipo/invitaciones'), async ({ request }) => {
      await esperar()
      return dueno(request) ?? invitar(ANTIGUA, (await request.json()) as NuevaInvitacion, 'antigua')
    }),
    http.delete(url('/api/tienda/equipo/invitaciones/:id'), async ({ params, request }) => {
      await esperar()
      const falta = dueno(request)
      if (falta) return falta
      estado.invitaciones = estado.invitaciones.filter((i) => i.id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
    http.put(url('/api/tienda/equipo/:id/rol'), async ({ params, request }) => {
      await esperar()
      const falta = dueno(request)
      if (falta) return falta
      const m = estado.miembros.find((x) => x.id === Number(params.id))
      if (!m) return noEncontrado('Esa persona no está en el equipo de Antigua')
      const { rol } = (await request.json()) as { rol: RolTienda }
      const error = sinDueno(m, rol)
      if (error) return error
      m.rol = rol
      return HttpResponse.json(m)
    }),
    http.delete(url('/api/tienda/equipo/:id'), async ({ params, request }) => {
      await esperar()
      const m = estado.miembros.find((x) => x.id === Number(params.id))
      if (!m) return noEncontrado('Esa persona no está en el equipo de Antigua')
      const esElMismo = estado.miembros.find((x) => x.rol === miRol(request))?.id === m.id
      const falta = esElMismo ? null : dueno(request)
      if (falta) return falta
      const error = sinDueno(m, null)
      if (error) return error
      estado.miembros = estado.miembros.filter((x) => x.id !== m.id)
      return new HttpResponse(null, { status: 204 })
    }),

    // la persona invitada (en el mock, juanp)
    http.get(url('/api/cuenta/invitaciones'), async () => {
      await esperar()
      return HttpResponse.json(estado.invitaciones.filter((i) => i.username === 'juanp'))
    }),
    http.post(url('/api/cuenta/invitaciones/:id/aceptar'), async ({ params }) => {
      await esperar()
      const i = estado.invitaciones.find((x) => x.id === Number(params.id) && x.username === 'juanp')
      if (!i) return noEncontrado('No tenés esa invitación: puede que la hayan cancelado.')
      estado.invitaciones = estado.invitaciones.filter((x) => x.id !== i.id)
      const sesion: SesionRespuesta = {
        usuario: 'juanp', nombre: 'Juan Pérez',
        modos: { jugador: true, admin: false, tiendas: [{ tiendaId: i.tiendaId, tienda: i.tienda, rol: i.rol, enTorneo: true }] },
      }
      return HttpResponse.json(sesion)
    }),
    http.delete(url('/api/cuenta/invitaciones/:id'), async ({ params }) => {
      await esperar()
      estado.invitaciones = estado.invitaciones.filter((x) => x.id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),

    // B15: jueces asignados por el admin; en el mock, la cuenta que mira es juanp
    http.get(url('/api/cuenta/jueces'), async () => {
      await esperar()
      return HttpResponse.json(estado.jueces.filter((j) => j.juez === 'Juan Pérez'))
    }),
    http.post(url('/api/cuenta/jueces/:id/aceptar'), async ({ params }) => {
      await esperar()
      const j = estado.jueces.find((x) => x.id === Number(params.id))
      if (!j) return noEncontrado('No tenés esa asignación: puede que el admin la haya sacado.')
      j.aceptado = true
      return HttpResponse.json(estado.jueces.filter((x) => x.juez === 'Juan Pérez'))
    }),
    http.delete(url('/api/cuenta/jueces/:id'), async ({ params }) => {
      await esperar()
      estado.jueces = estado.jueces.filter((x) => x.id !== Number(params.id))
      return HttpResponse.json(estado.jueces.filter((x) => x.juez === 'Juan Pérez'))
    }),
    http.get(url('/api/admin/eventos/:id/jueces'), async ({ params }) => {
      await esperar()
      return HttpResponse.json(estado.jueces.filter((j) => j.eventoId === Number(params.id)))
    }),
    http.post(url('/api/admin/eventos/:id/jueces'), async ({ params, request }) => {
      await esperar()
      const { usuario } = (await request.json()) as { usuario: string }
      const m = estado.miembros.find((x) => x.username === usuario.trim().toLowerCase() && x.rol === 'JUEZ')
      if (!m) return invalido(`${usuario} no es juez de ninguna tienda: primero tiene que estar en un equipo como juez.`)
      const eventoId = Number(params.id)
      const juez = m.nombre ?? m.username
      if (estado.jueces.some((j) => j.eventoId === eventoId && j.juez === juez)) return invalido(`${m.username} ya está asignado a este evento.`)
      estado.jueces.push({ id: estado.siguiente++, eventoId, evento: null, tienda: 'Antigua', inicio: new Date().toISOString(), juez, aceptado: false })
      return HttpResponse.json(estado.jueces.filter((j) => j.eventoId === eventoId))
    }),
    http.delete(url('/api/admin/jueces/:id'), async ({ params }) => {
      await esperar()
      const j = estado.jueces.find((x) => x.id === Number(params.id))
      if (!j) return noEncontrado('No existe esa asignación')
      estado.jueces = estado.jueces.filter((x) => x.id !== j.id)
      return HttpResponse.json(estado.jueces.filter((x) => x.eventoId === j.eventoId))
    }),

    // el admin
    http.get(url('/api/admin/invitaciones'), async () => {
      await esperar()
      return HttpResponse.json(estado.invitaciones)
    }),
    http.post(url('/api/admin/tiendas/:tiendaId/invitaciones'), async ({ params, request }) => {
      await esperar()
      const tiendaId = Number(params.tiendaId)
      const tienda = { 1: 'Magic Dealers', 2: 'Antigua', 3: 'Card Citadel' }[tiendaId] ?? 'la tienda'
      return invitar({ tiendaId, tienda }, (await request.json()) as NuevaInvitacion, 'admin')
    }),
    http.delete(url('/api/admin/invitaciones/:id'), async ({ params }) => {
      await esperar()
      estado.invitaciones = estado.invitaciones.filter((x) => x.id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
