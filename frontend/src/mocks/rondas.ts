// Back simulado de las rondas (S6) para cualquier fecha en curso: 5 jugadores, 2 rondas suizas, sin
// top. Como los resultados llegan en S7, acá cada ronda publicada se "juega" sola (gana el de la
// izquierda) para poder seguir. Los tests lo vuelven a cero con reiniciarRondas().

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type { FechaAdmin, JugadorRef, MesaRonda, RondaPanel, Rondas } from '../api/tipos'
import { FECHAS } from './datos'

const url = (ruta: string) => API_URL + ruta
const EN_CURSO = FECHAS.find((f) => f.estado === 'EN_CURSO')!
export const JUGADORES_RONDA: JugadorRef[] = ['Ana', 'Beto', 'Caro', 'Dani', 'Eze'].map((nombre, i) => ({ id: 601 + i, nombre }))

interface Estado {
  rondasSuizas: number
  rondas: RondaPanel[]
  borrador: RondaPanel | null
  drops: Map<number, number>
  terminada: boolean
}
let estado: Estado

export function reiniciarRondas() {
  estado = { rondasSuizas: 2, rondas: [], borrador: null, drops: new Map(), terminada: false }
}
reiniciarRondas()

const invalido = (detail: string) => HttpResponse.json({ title: 'Dato inválido', status: 400, detail }, { status: 400 })

function puntos(id: number) {
  return estado.rondas.flatMap((r) => r.mesas).filter((m) => m.ganadorId === id).length * 3
}

function respuesta(): Rondas {
  const fecha: FechaAdmin = {
    id: EN_CURSO.id, tiendaId: EN_CURSO.tiendaId, tienda: EN_CURSO.tienda, semana: EN_CURSO.semana, dia: EN_CURSO.dia,
    inicio: EN_CURSO.inicio, estado: estado.terminada ? 'TERMINADA' : 'EN_CURSO', definitiva: estado.terminada,
    cargadaPor: 'antigua', cupo: 16, topCut: null, rondasSuizas: estado.rondasSuizas, corte: null,
  }
  const siguiente = estado.terminada ? 'TERMINADA' : estado.borrador ? 'BORRADOR'
    : estado.rondas.length < estado.rondasSuizas ? 'GENERAR' : 'TERMINAR'
  const jugadores = [...JUGADORES_RONDA].sort((a, b) => puntos(b.id) - puntos(a.id) || a.id - b.id).map((j, i) => {
    const jugadas = estado.rondas.flatMap((r) => r.mesas).filter((m) => m.a.id === j.id || m.b?.id === j.id)
    const v = jugadas.filter((m) => m.ganadorId === j.id).length
    return {
      inscripcionId: j.id - 600, jugadorId: j.id, nombre: j.nombre, posicion: i + 1, puntos: v * 3,
      victorias: v, derrotas: jugadas.length - v, empates: 0, omw: 0.5, dropEnRonda: estado.drops.get(j.id) ?? null,
    }
  })
  return {
    fecha, siguiente, etiquetaSiguiente: siguiente === 'GENERAR' ? `Ronda ${estado.rondas.length + 1}` : null, aviso: null,
    rondasSuizasJugadas: estado.rondas.length, rondas: estado.rondas,
    borrador: estado.borrador && { ...estado.borrador, repetidas: [] }, jugadores,
  }
}

function armar(): RondaPanel {
  const n = estado.rondas.length + 1
  const activos = respuesta().jugadores.filter((j) => j.dropEnRonda === null).map((j) => JUGADORES_RONDA.find((x) => x.id === j.jugadorId)!)
  // ronda 2 corrida en uno para no repetir la ronda 1 (alcanza para el mock)
  const orden = n % 2 === 0 ? [...activos.slice(1), activos[0]] : activos
  const mesas: MesaRonda[] = []
  for (let i = 0; i + 1 < orden.length; i += 2) mesas.push({ mesa: mesas.length + 1, a: orden[i], b: orden[i + 1], ganadorId: null, enJuego: false })
  if (orden.length % 2) mesas.push({ mesa: null, a: orden.at(-1)!, b: null, ganadorId: null, enJuego: false })
  return { ronda: n, etiqueta: String(n), mesas }
}

export function handlersRondas(espera = 0) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  const base = '/api/tienda/fechas/:id'
  return [
    http.get(url(`${base}/rondas`), async () => {
      await esperar()
      return HttpResponse.json(respuesta())
    }),
    http.post(url(`${base}/rondas/generar`), async () => {
      await esperar()
      if (respuesta().siguiente !== 'GENERAR') return invalido('No hay nada para armar.')
      estado.borrador = armar()
      return HttpResponse.json(respuesta())
    }),
    http.post(url(`${base}/rondas/borrador/intercambio`), async ({ request }) => {
      await esperar()
      const { jugadorA, jugadorB } = (await request.json()) as { jugadorA: number; jugadorB: number }
      const mesas = estado.borrador!.mesas
      const lugar = (id: number) => mesas.findIndex((m) => m.a.id === id || m.b?.id === id)
      const [ia, ib] = [lugar(jugadorA), lugar(jugadorB)]
      if (ia === ib) return invalido('Ya juegan en la misma mesa.')
      const ja = JUGADORES_RONDA.find((j) => j.id === jugadorA)!
      const jb = JUGADORES_RONDA.find((j) => j.id === jugadorB)!
      const poner = (m: MesaRonda, viejo: number, nuevo: JugadorRef) => (m.a.id === viejo ? { ...m, a: nuevo } : { ...m, b: nuevo })
      mesas[ia] = poner(mesas[ia], jugadorA, jb)
      mesas[ib] = poner(mesas[ib], jugadorB, ja)
      return HttpResponse.json(respuesta())
    }),
    http.delete(url(`${base}/rondas/borrador`), async () => {
      await esperar()
      estado.borrador = null
      return HttpResponse.json(respuesta())
    }),
    http.post(url(`${base}/rondas/publicar`), async () => {
      await esperar()
      if (!estado.borrador) return invalido('No hay ninguna ronda en borrador para publicar.')
      estado.rondas.push({ ...estado.borrador, mesas: estado.borrador.mesas.map((m) => ({ ...m, ganadorId: m.a.id, enJuego: false })) })
      estado.borrador = null
      return HttpResponse.json(respuesta())
    }),
    http.put(url(`${base}/rondas/cantidad`), async ({ request }) => {
      await esperar()
      const { rondas } = (await request.json()) as { rondas: number }
      if (rondas < estado.rondas.length) return invalido(`Ya se armaron ${estado.rondas.length} rondas: no pueden ser menos.`)
      estado.rondasSuizas = rondas
      return HttpResponse.json(respuesta())
    }),
    http.put(url(`${base}/inscripciones/:inscripcion/drop`), async ({ params, request }) => {
      await esperar()
      const { drop } = (await request.json()) as { drop: boolean }
      const jugador = Number(params.inscripcion) + 600
      if (drop) estado.drops.set(jugador, estado.rondas.length)
      else estado.drops.delete(jugador)
      return HttpResponse.json(respuesta())
    }),
    http.post(url(`${base}/terminar`), async () => {
      await esperar()
      if (respuesta().siguiente !== 'TERMINAR') return invalido('Todavía no se puede terminar.')
      estado.terminada = true
      return HttpResponse.json(respuesta())
    }),
  ]
}
