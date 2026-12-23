// Back simulado de la inscripción (S5): el evento PROXIMA de los datos tiene cupo 2, con uno anotado.
// Guarda estado entre pedidos; los tests lo vuelven a cero con reiniciarInscripciones().

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import { JUGADORES_RONDA } from './rondas'
import type { DatosEvento, HistorialPedido, HistorialSinCuenta, InscripcionesTienda, InscripcionTienda, Inscriptos, MiInscripcion } from '../api/tipos'
import { EVENTOS } from './datos'

const url = (ruta: string) => API_URL + ruta
export const EVENTO_PROXIMA = EVENTOS.find((f) => f.estado === 'PROXIMA')!
/** El jugador de la cuenta de ejemplo (juanp). */
const MAIL_CON_CUENTA = 'juan@mail.com'
const YO = { jugadorId: 1, nombre: 'Juan Pérez' }

interface Estado { cupo: number; abierta: boolean; lista: InscripcionTienda[]; siguiente: number }
let estado: Estado
let seguidas: number[]
let pedido: HistorialSinCuenta | null
let paraRevisar: HistorialPedido[]
const PARA_REVISAR: HistorialPedido[] = [
  { id: 1, nombre: 'Nicolás', username: 'nicolas', email: 'nicolas@mail.com', jugadorId: 40, choque: null,
    registro: { jugadorId: 503, nombre: 'Nico P.', tiendas: ['Antigua'], eventos: 1, desde: '2026-11-24', hasta: '2026-11-24' },
    quiere: [{ eventoId: 900, evento: 'Liga de Antigua, fecha 4', dia: '2026-11-24', puesto: 3 }], tiene: [],
    cuentaCreadaEn: '2026-12-09T15:00:00Z', creadoEn: '2026-12-12T15:00:00Z' },
  { id: 2, nombre: 'Julián', username: 'julian', email: 'julian@mail.com', jugadorId: 41, choque: 'Liga de los viernes, fecha 3',
    registro: { jugadorId: 504, nombre: 'Juli', tiendas: ['Card Citadel'], eventos: 1, desde: '2026-12-04', hasta: '2026-12-04' },
    quiere: [{ eventoId: 901, evento: 'Liga de los viernes, fecha 3', dia: '2026-12-04', puesto: 5 }],
    tiene: [{ eventoId: 901, evento: 'Liga de los viernes, fecha 3', dia: '2026-12-04', puesto: 11 }],
    cuentaCreadaEn: '2026-12-01T15:00:00Z', creadoEn: '2026-12-12T15:00:00Z' },
]
export const SIN_CUENTA: HistorialSinCuenta[] = [
  { jugadorId: 501, nombre: 'Rodri A.', tiendas: ['Antigua'], eventos: 3, desde: '2026-08-04', hasta: '2026-09-15' },
  { jugadorId: 502, nombre: 'Rodrigo T.', tiendas: ['Magic Dealers'], eventos: 1, desde: '2026-10-05', hasta: '2026-10-05' },
]

export function reiniciarInscripciones() {
  seguidas = []
  pedido = null
  paraRevisar = PARA_REVISAR
  estado = {
    cupo: 2, abierta: true, siguiente: 3,
    lista: [{ id: 1, jugadorId: 501, nombre: 'Ana Gómez', conCuenta: true, presente: false, lugarEspera: null, anotadoEn: '2026-12-01T10:00:00Z', deckList: null, gratis: null }],
  }
}
reiniciarInscripciones()

const invalido = (detail: string) => HttpResponse.json({ title: 'Dato inválido', status: 400, detail }, { status: 400 })

/** Recalcula quién tiene lugar y el orden de la espera (como el back). */
function ordenar() {
  let anotados = 0
  let espera = 0
  for (const i of estado.lista) {
    if (anotados < estado.cupo) {
      anotados++
      i.lugarEspera = null
    } else {
      i.lugarEspera = ++espera
      i.presente = false
    }
  }
}

function lista(): InscripcionesTienda {
  ordenar()
  const anotados = estado.lista.filter((i) => i.lugarEspera === null)
  return {
    evento: {
      id: EVENTO_PROXIMA.id, tiendaId: EVENTO_PROXIMA.tiendaId, tienda: EVENTO_PROXIMA.tienda,
      tipo: EVENTO_PROXIMA.tipo, nombre: EVENTO_PROXIMA.nombre, mejorDeSuizo: EVENTO_PROXIMA.mejorDeSuizo, mejorDeTop: EVENTO_PROXIMA.mejorDeTop,
      formato: EVENTO_PROXIMA.formato, pideLista: EVENTO_PROXIMA.pideLista, listaHasta: EVENTO_PROXIMA.listaHasta, verMazo: EVENTO_PROXIMA.verMazo,
      dia: EVENTO_PROXIMA.dia, inicio: EVENTO_PROXIMA.inicio, estado: estado.abierta ? 'PROXIMA' : 'EN_CURSO',
      definitiva: false, cargadaPor: 'antigua', cupo: estado.cupo, topCut: 8,
      rondasSuizas: estado.abierta ? null : 3, corte: null, publicado: true,
    },
    abierta: estado.abierta,
    presentes: anotados.filter((i) => i.presente).length,
    anotados,
    espera: estado.lista.filter((i) => i.lugarEspera !== null),
    jueces: [],
  }
}

function agregar(jugadorId: number, nombre: string, conCuenta: boolean) {
  if (!estado.abierta) return invalido('El evento ya empezó: la lista la maneja la tienda.')
  if (estado.lista.some((i) => i.jugadorId === jugadorId)) {
    return invalido(conCuenta ? 'Ya estás anotado en este evento.' : `${nombre} ya está en la lista.`)
  }
  estado.lista.push({ id: estado.siguiente++, jugadorId, nombre, conCuenta, presente: false, lugarEspera: null, anotadoEn: new Date().toISOString(), deckList: null, gratis: null })
  return null
}

function mia(): MiInscripcion | null {
  ordenar()
  const i = estado.lista.find((x) => x.jugadorId === YO.jugadorId)
  return i ? { evento: EVENTO_PROXIMA, lugarEspera: i.lugarEspera, deckList: i.deckList } : null
}

export function handlersInscripcion(espera = 0) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  const conToken = (request: Request) => request.headers.get('Authorization')?.startsWith('Bearer ')
  const sinToken = () => HttpResponse.json({ title: 'No autorizado', status: 401, detail: 'Falta el token.' }, { status: 401 })
  return [
    http.get(url('/api/eventos/:id/inscriptos'), async () => {
      await esperar()
      const l = lista()
      const ref = (i: InscripcionTienda) => ({ id: i.jugadorId, nombre: i.nombre })
      return HttpResponse.json<Inscriptos>({ cupo: estado.cupo, abierta: estado.abierta, anotados: l.anotados.map(ref), espera: l.espera.map(ref) })
    }),
    http.post(url('/api/eventos/:id/inscripcion'), async ({ request }) => {
      await esperar()
      if (!conToken(request)) return sinToken()
      return agregar(YO.jugadorId, YO.nombre, true) ?? HttpResponse.json(mia(), { status: 201 })
    }),
    http.put(url('/api/eventos/:id/inscripcion/lista'), async ({ request }) => {
      await esperar()
      if (!conToken(request)) return sinToken()
      const { texto } = (await request.json()) as { texto: string }
      const i = estado.lista.find((x) => x.jugadorId === YO.jugadorId)
      if (!i) return invalido('Anotate al evento antes de cargar tu lista.')
      i.deckList = texto.trim() || null
      return new HttpResponse(null, { status: 204 })
    }),
    http.delete(url('/api/eventos/:id/inscripcion'), async ({ request }) => {
      await esperar()
      if (!conToken(request)) return sinToken()
      if (!estado.abierta) return invalido('El evento ya empezó: la lista la maneja la tienda.')
      estado.lista = estado.lista.filter((i) => i.jugadorId !== YO.jugadorId)
      return new HttpResponse(null, { status: 204 })
    }),
    http.get(url('/api/cuenta/tiendas-seguidas'), ({ request }) => conToken(request) ? HttpResponse.json(seguidas) : sinToken()),
    http.put(url('/api/cuenta/tiendas-seguidas/:id'), ({ params }) => {
      seguidas = [...new Set([...seguidas, Number(params.id)])]
      return new HttpResponse(null, { status: 204 })
    }),
    http.delete(url('/api/cuenta/tiendas-seguidas/:id'), ({ params }) => {
      seguidas = seguidas.filter((id) => id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
    http.get(url('/api/admin/historiales'), () => HttpResponse.json(paraRevisar)),
    http.post(url('/api/admin/historiales/:id/:accion'), ({ params }) => {
      paraRevisar = paraRevisar.filter((h) => h.id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
    http.get(url('/api/cuenta/historial/buscar'), ({ request }) => {
      const q = new URL(request.url).searchParams.get('q')!.toLowerCase()
      return HttpResponse.json(SIN_CUENTA.filter((h) => h.nombre.toLowerCase().includes(q)))
    }),
    http.get(url('/api/cuenta/historial'), () => pedido ? HttpResponse.json(pedido) : new HttpResponse(null, { status: 204 })),
    http.post(url('/api/cuenta/historial'), async ({ request }) => {
      const { jugadorId } = (await request.json()) as { jugadorId: number }
      pedido = SIN_CUENTA.find((h) => h.jugadorId === jugadorId)!
      return HttpResponse.json(pedido)
    }),
    http.delete(url('/api/cuenta/historial'), () => {
      pedido = null
      return new HttpResponse(null, { status: 204 })
    }),
    http.get(url('/api/cuenta/inscripciones'), async ({ request }) => {
      await esperar()
      if (!conToken(request)) return sinToken()
      const m = mia()
      return HttpResponse.json(m && estado.abierta ? [m] : [])
    }),

    // panel de la tienda. B6: torneo de la tienda y especial del admin
    http.post(url('/api/tienda/torneos'), async ({ request }) => {
      await esperar()
      const { nombre, inicio, cupo, topCut, publicado } = (await request.json()) as DatosEvento
      return HttpResponse.json({
        id: 95, tiendaId: 4, tienda: 'Dragon Shop', tipo: 'TORNEO', nombre,
        dia: inicio.slice(0, 10), inicio: `${inicio}:00-03:00`, estado: 'PROXIMA', definitiva: false, cargadaPor: 'dragon', cupo, topCut,
        rondasSuizas: null, corte: null, publicado,
      }, { status: 201 })
    }),
    http.post(url('/api/admin/eventos'), async ({ request }) => {
      await esperar()
      const { tiendaId, convencion, tipo, nombre, inicio, cupo, topCut } = (await request.json()) as
        { tiendaId: number | null; convencion: { nombre: string } | null; tipo: string; nombre: string; inicio: string; cupo: number; topCut: number | null }
      return HttpResponse.json({
        id: convencion ? 95 : 94, tiendaId: tiendaId ?? 50, tienda: convencion?.nombre ?? 'Antigua', tipo, nombre, dia: inicio.slice(0, 10), inicio: `${inicio}:00-03:00`,
        estado: 'PROXIMA', definitiva: false, cargadaPor: 'admin', cupo, topCut, rondasSuizas: null, corte: null,
      }, { status: 201 })
    }),
    http.get(url('/api/tienda/eventos/:id/inscripciones'), async ({ params }) => {
      await esperar()
      const enCurso = EVENTOS.some((e) => e.id === Number(params.id) && e.estado !== 'PROXIMA')
      return HttpResponse.json(enCurso ? {
        ...lista(), abierta: false, evento: { ...lista().evento, id: Number(params.id), estado: 'EN_CURSO' as const },
        anotados: JUGADORES_RONDA.map((j, i) => ({ id: j.id - 600, jugadorId: j.id, nombre: j.nombre, conCuenta: true, presente: true, lugarEspera: null, anotadoEn: '2026-12-01T12:00:00Z', deckList: i ? null : '4 Dragón', gratis: null })),
      } : lista())
    }),
    http.patch(url('/api/tienda/eventos/:id'), async ({ request }) => {
      await esperar()
      const { cupo } = (await request.json()) as { cupo: number }
      const anotados = lista().anotados.length
      if (cupo < anotados) return invalido(`Ya hay ${anotados} anotados: el cupo no puede ser menor.`)
      estado.cupo = cupo
      return HttpResponse.json(lista().evento)
    }),
    http.post(url('/api/tienda/eventos/:id/avisar-mazo'), async () => {
      await esperar()
      return new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/tienda/eventos/:id/inscripciones'), async ({ request }) => {
      await esperar()
      const { email, username } = (await request.json()) as { email: string; username: string }
      const error = email === MAIL_CON_CUENTA ? agregar(YO.jugadorId, YO.nombre, true) : agregar(900 + estado.siguiente, username, false)
      return error ?? HttpResponse.json(lista())
    }),
    http.post(url('/api/tienda/eventos/:id/cuenta'), async ({ request }) => {
      const { email } = (await request.json()) as { email: string }
      return HttpResponse.json({ username: email === MAIL_CON_CUENTA ? 'juanp' : null })
    }),
    http.delete(url('/api/tienda/eventos/:id/inscripciones/:inscripcion'), async ({ params }) => {
      await esperar()
      estado.lista = estado.lista.filter((i) => i.id !== Number(params.inscripcion))
      return HttpResponse.json(lista())
    }),
    http.put(url('/api/tienda/eventos/:id/inscripciones/:inscripcion/presente'), async ({ params, request }) => {
      await esperar()
      const { presente } = (await request.json()) as { presente: boolean }
      const i = estado.lista.find((x) => x.id === Number(params.inscripcion))!
      if (i.lugarEspera !== null && presente) return invalido(`${i.nombre} está en la lista de espera.`)
      i.presente = presente
      return HttpResponse.json(lista())
    }),
    http.post(url('/api/tienda/eventos/:id/presentes'), async () => {
      await esperar()
      lista().anotados.forEach((i) => { i.presente = true })
      return HttpResponse.json(lista())
    }),
    http.post(url('/api/tienda/eventos/:id/empezar'), async () => {
      await esperar()
      if (lista().presentes < 4) return invalido('Marcá quiénes vinieron: hacen falta al menos 4 presentes para empezar.')
      estado.abierta = false
      return HttpResponse.json(lista().evento)
    }),
    http.delete(url('/api/tienda/eventos/:id/empezar'), async () => {
      await esperar()
      estado.abierta = true
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
