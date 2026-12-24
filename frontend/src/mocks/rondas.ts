// Back simulado de las rondas (S6 y S7) para cualquier evento en curso: 5 jugadores, 2 rondas suizas,
// sin top. Las mesas publicadas quedan en juego hasta que el juez carga el resultado (en la app real
// también lo reportan los jugadores). Los tests lo vuelven a cero con reiniciarRondas().

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type { EventoAdmin, JugadorRef, MesaRonda, Reloj, RondaPanel, Rondas, Sancion, TipoSancion } from '../api/tipos'
import { EVENTOS } from './datos'

const url = (ruta: string) => API_URL + ruta
const EN_CURSO = EVENTOS.find((f) => f.estado === 'EN_CURSO')!
export const JUGADORES_RONDA: JugadorRef[] = ['Ana', 'Beto', 'Caro', 'Dani', 'Eze'].map((nombre, i) => ({ id: 601 + i, nombre }))

interface Estado {
  rondasSuizas: number
  rondas: RondaPanel[]
  borrador: RondaPanel | null
  drops: Map<number, number>
  terminada: boolean
  reloj: Reloj | null
  partidos: number
  sanciones: Sancion[]
}
let estado: Estado

export function reiniciarRondas() {
  estado = { rondasSuizas: 2, rondas: [], borrador: null, drops: new Map(), terminada: false, reloj: null, partidos: 0, sanciones: [] }
}
reiniciarRondas()

const invalido = (detail: string) => HttpResponse.json({ title: 'Dato inválido', status: 400, detail }, { status: 400 })

const jugadas = (id: number) => estado.rondas.flatMap((r) => r.mesas).filter((m) => !m.enJuego && (m.a.id === id || m.b?.id === id))
const ganadas = (id: number) => jugadas(id).filter((m) => m.ganadorId === id).length
const empatadas = (id: number) => jugadas(id).filter((m) => m.ganadorId === null).length
const puntos = (id: number) => ganadas(id) * 3 + empatadas(id)

function respuesta(): Rondas {
  const evento: EventoAdmin = {
    id: EN_CURSO.id, tiendaId: EN_CURSO.tiendaId, tienda: EN_CURSO.tienda, tipo: EN_CURSO.tipo, nombre: EN_CURSO.nombre, mejorDeSuizo: EN_CURSO.mejorDeSuizo, mejorDeTop: EN_CURSO.mejorDeTop, formato: EN_CURSO.formato, pideLista: EN_CURSO.pideLista, listaHasta: EN_CURSO.listaHasta, verMazo: EN_CURSO.verMazo, dia: EN_CURSO.dia,
    inicio: EN_CURSO.inicio, estado: estado.terminada ? 'TERMINADA' : 'EN_CURSO', definitiva: estado.terminada,
    cargadaPor: 'antigua', cupo: 16, topCut: null, rondasSuizas: estado.rondasSuizas, corte: null, publicado: true, direccion: null, pasesDestino: null,
  }
  const enJuego = estado.rondas.at(-1)?.mesas.some((m) => m.enJuego)
  const siguiente = estado.terminada ? 'TERMINADA' : estado.borrador ? 'BORRADOR' : enJuego ? 'ESPERANDO_RESULTADOS'
    : estado.rondas.length < estado.rondasSuizas ? 'GENERAR' : 'TERMINAR'
  const jugadores = [...JUGADORES_RONDA].sort((a, b) => puntos(b.id) - puntos(a.id) || a.id - b.id).map((j, i) => {
    const v = ganadas(j.id)
    const e = empatadas(j.id)
    return {
      inscripcionId: j.id - 600, jugadorId: j.id, nombre: j.nombre, posicion: i + 1, puntos: puntos(j.id),
      victorias: v, derrotas: jugadas(j.id).length - v - e, empates: e, omw: 0.5, dropEnRonda: estado.drops.get(j.id) ?? null,
    }
  })
  return {
    evento, siguiente, etiquetaSiguiente: siguiente === 'GENERAR' ? `Ronda ${estado.rondas.length + 1}` : null, aviso: null,
    rondasSuizasJugadas: estado.rondas.length, rondas: estado.rondas,
    borrador: estado.borrador && { ...estado.borrador, repetidas: [] }, jugadores,
    reloj: estado.reloj && { ...estado.reloj, ahora: new Date().toISOString() },
    sanciones: estado.sanciones,
  }
}

function armar(): RondaPanel {
  const n = estado.rondas.length + 1
  const activos = respuesta().jugadores.filter((j) => j.dropEnRonda === null).map((j) => JUGADORES_RONDA.find((x) => x.id === j.jugadorId)!)
  // ronda 2 corrida en uno para no repetir la ronda 1 (alcanza para el mock)
  const orden = n % 2 === 0 ? [...activos.slice(1), activos[0]] : activos
  const mesas: MesaRonda[] = []
  const vacia = { ganadorId: null, enJuego: false, partidoId: null, gamesA: null, gamesB: null, reportadoPor: null }
  for (let i = 0; i + 1 < orden.length; i += 2) mesas.push({ ...vacia, mesa: mesas.length + 1, a: orden[i], b: orden[i + 1] })
  if (orden.length % 2) mesas.push({ ...vacia, mesa: null, a: orden.at(-1)!, b: null })
  return { ronda: n, etiqueta: String(n), mesas }
}

function cambiarMesa(partidoId: number, cambio: (m: MesaRonda) => MesaRonda) {
  estado.rondas = estado.rondas.map((r) => ({ ...r, mesas: r.mesas.map((m) => (m.partidoId === partidoId ? cambio(m) : m)) }))
}

export function handlersRondas(espera = 0) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  const base = '/api/tienda/eventos/:id'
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
    http.put(url(`${base}/rondas/cantidad`), async ({ request }) => {
      await esperar()
      estado.rondasSuizas = ((await request.json()) as { rondas: number }).rondas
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
      estado.rondas.push({
        ...estado.borrador,
        mesas: estado.borrador.mesas.map((m) => ({
          ...m, partidoId: ++estado.partidos,
          ...(m.b ? { enJuego: true, gamesA: 0, gamesB: 0 } : { ganadorId: m.a.id, gamesA: 2, gamesB: 0 }),
        })),
      })
      estado.borrador = null
      return HttpResponse.json(respuesta())
    }),
    http.post(url(`${base}/rondas/reloj`), async () => {
      await esperar()
      const ronda = estado.rondas.length
      if (!ronda) return invalido('Primero publicá una ronda.')
      if (estado.reloj?.ronda === ronda) return invalido('El tiempo de esta ronda ya está corriendo.')
      const inicio = Date.now()
      const iso = (ms: number) => new Date(inicio + ms).toISOString()
      estado.reloj = { ronda, inicio: iso(0), finPartida: iso(35 * 60_000), finAdicional: iso(45 * 60_000), ahora: iso(0), finMazo: null, pausa: null }
      return HttpResponse.json(respuesta())
    }),
    http.put(url(`${base}/partidos/:partido/resultado`), async ({ params, request }) => {
      await esperar()
      const { gamesA, gamesB } = (await request.json()) as { gamesA: number; gamesB: number }
      if (gamesA === gamesB && gamesA > 1) return invalido('Un 2-2 no puede ser: al mejor de 3, el que gana dos games gana el match.')
      cambiarMesa(Number(params.partido), (m) => ({
        ...m, enJuego: false, gamesA, gamesB, reportadoPor: 'el juez',
        ganadorId: gamesA === gamesB ? null : gamesA > gamesB ? m.a.id : m.b!.id,
      }))
      return HttpResponse.json(respuesta())
    }),
    http.delete(url(`${base}/partidos/:partido/resultado`), async ({ params }) => {
      await esperar()
      cambiarMesa(Number(params.partido), (m) => ({ ...m, enJuego: true, ganadorId: null, gamesA: 0, gamesB: 0, reportadoPor: null }))
      return HttpResponse.json(respuesta())
    }),
    http.post(url(`${base}/rondas/reloj/pausa`), async () => {
      await esperar()
      estado.reloj!.pausa = new Date().toISOString()
      return HttpResponse.json(respuesta())
    }),
    http.delete(url(`${base}/rondas/reloj/pausa`), async () => {
      await esperar()
      estado.reloj!.pausa = null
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
    // B13: el mock anota la sanción y la saca; no cambia las mesas
    http.post(url(`${base}/sanciones`), async ({ request }) => {
      await esperar()
      const p = (await request.json()) as { inscripcionId: number; tipo: TipoSancion; motivo: string }
      const jugador = JUGADORES_RONDA.find((j) => j.id - 600 === p.inscripcionId)!
      const texto = { ADVERTENCIA: 'Advertencia', PIERDE_PARTIDA: 'Pierde la partida', DESCALIFICACION: 'Descalificación' }[p.tipo]
      estado.sanciones.push({ id: estado.sanciones.length + 1, inscripcionId: p.inscripcionId, jugador: jugador.nombre, tipo: p.tipo, texto,
        motivo: p.motivo, ronda: estado.rondas.length })
      return HttpResponse.json(respuesta())
    }),
    http.delete(url(`${base}/sanciones/:sancion`), async ({ params }) => {
      await esperar()
      estado.sanciones = estado.sanciones.filter((s) => s.id !== Number(params.sancion))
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
