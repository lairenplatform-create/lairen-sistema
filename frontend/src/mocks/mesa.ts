// Back simulado de "Mi mesa" (S7): Juan Pérez (la cuenta de ejemplo) juega la ronda 1 del evento en
// curso contra Beto, y la página pública ve las vidas en vivo. Los tests lo vuelven a cero con
// reiniciarMesa() y pueden dejarlo sin mesa con sinMesa().

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type { JugadorRef, LadoMesa, MiMesa, Reloj, Vivo } from '../api/tipos'
import { DETALLE_EN_CURSO, EVENTOS } from './datos'

const url = (ruta: string) => API_URL + ruta
const EN_CURSO = EVENTOS.find((f) => f.estado === 'EN_CURSO')!
const RIVAL_MESA = { jugadorId: 702, nombre: 'Beto Rival' }

let mesa: MiMesa | null

/** Un reloj largado hace `minutos` (para probar el tiempo adicional). */
/** @param mazo con los 5 minutos de ver el mazo rival (B9); @param top sin límite, cuenta para arriba */
export function relojDeHace(minutos: number, { mazo = false, top = false } = {}): Reloj {
  const inicio = Date.now() - minutos * 60_000
  const iso = (ms: number) => new Date(inicio + ms).toISOString()
  const juego = mazo ? 5 * 60_000 : 0
  return { ronda: 1, inicio: iso(0), finMazo: mazo ? iso(juego) : null, finPartida: top ? null : iso(juego + 35 * 60_000),
    finAdicional: top ? null : iso(juego + 45 * 60_000), ahora: new Date().toISOString(), pausa: null }
}

export function reiniciarMesa() {
  mesa = {
    eventoId: EN_CURSO.id, tienda: EN_CURSO.tienda, ronda: 1, etiqueta: '1', mesa: 3, partidoId: 501, paraGanar: 2, listaRival: null, sanciones: [],
    yo: { jugadorId: 1, nombre: 'Juan Pérez', vidas: 20, games: 0 }, rival: { ...RIVAL_MESA, vidas: 20, games: 0 },
    rivalConCuenta: true, enJuego: true, ganadorId: null, gamesGanador: null, gamesPerdedor: null, reportadoPor: null,
    turnoAdicional: null, reloj: null, corte: false, puedeDrop: false, drop: false,
  }
}
reiniciarMesa()

/** Para los tests: el jugador no está jugando ningún evento, o cambiar algo de su mesa. */
export function sinMesa() {
  mesa = null
}
export function cambiarMesa(cambio: Partial<MiMesa>) {
  mesa = { ...mesa!, ...cambio }
}

const invalido = (detail: string) => HttpResponse.json({ title: 'Dato inválido', status: 400, detail }, { status: 400 })
const VIDAS = 20

export function handlersMesa(espera = 0) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  /** La mesa en juego, o el error que daría el back. */
  const enJuego = () => {
    if (!mesa) return invalido('No estás jugando ningún evento.')
    if (!mesa.enJuego) return invalido('Tu mesa ya tiene resultado. Si hay un error, hablá con el juez.')
    return null
  }
  const lado = (jugadorId: number): 'yo' | 'rival' => (jugadorId === mesa!.yo.jugadorId ? 'yo' : 'rival')
  const otro = (l: 'yo' | 'rival') => (l === 'yo' ? 'rival' : 'yo')

  return [
    http.get(url('/api/cuenta/mesa'), async () => {
      await esperar()
      return mesa ? HttpResponse.json(mesa) : new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/cuenta/mesa/vidas'), async ({ request }) => {
      await esperar()
      const error = enJuego()
      if (error) return error
      const { jugadorId, cambio } = (await request.json()) as { jugadorId: number; cambio: number }
      const l = lado(jugadorId)
      const vidas = mesa![l]!.vidas + cambio
      if (vidas <= 0) {
        const ganador = mesa![otro(l)]!
        mesa = { ...mesa!, yo: { ...mesa!.yo, vidas: VIDAS }, rival: { ...mesa!.rival!, vidas: VIDAS } }
        mesa[otro(l)] = { ...mesa[otro(l)]!, games: Math.min(mesa.paraGanar, ganador.games + 1) }
      } else {
        mesa = { ...mesa!, [l]: { ...mesa![l]!, vidas } }
      }
      return HttpResponse.json(mesa)
    }),
    http.post(url('/api/cuenta/mesa/games'), async ({ request }) => {
      await esperar()
      const error = enJuego()
      if (error) return error
      const { jugadorId, cambio } = (await request.json()) as { jugadorId: number; cambio: number }
      const l = lado(jugadorId)
      mesa = { ...mesa!, [l]: { ...mesa![l]!, games: Math.max(0, Math.min(2, mesa![l]!.games + cambio)) } }
      return HttpResponse.json(mesa)
    }),
    http.post(url('/api/cuenta/mesa/turno'), async ({ request }) => {
      await esperar()
      const error = enJuego()
      if (error) return error
      const { cambio } = (await request.json()) as { cambio: number }
      mesa = { ...mesa!, turnoAdicional: Math.max(0, Math.min(6, (mesa!.turnoAdicional ?? 0) + cambio)) }
      return HttpResponse.json(mesa)
    }),
    http.post(url('/api/cuenta/mesa/reporte'), async ({ request }) => {
      await esperar()
      const error = enJuego()
      if (error) return error
      const { gamesMios, gamesRival } = (await request.json()) as { gamesMios: number; gamesRival: number }
      if (gamesMios === gamesRival && mesa!.corte) return invalido('En el top cut no puede haber empate: tiene que ganar alguno.')
      if (gamesMios === gamesRival && gamesMios > 1) return invalido('Un 2-2 no puede ser: al mejor de 3, el que gana dos games gana el match.')
      mesa = {
        ...mesa!, enJuego: false, reportadoPor: mesa!.yo.nombre, puedeDrop: true,
        ganadorId: gamesMios === gamesRival ? null : gamesMios > gamesRival ? mesa!.yo.jugadorId : mesa!.rival!.jugadorId,
        gamesGanador: Math.max(gamesMios, gamesRival), gamesPerdedor: Math.min(gamesMios, gamesRival),
      }
      return HttpResponse.json(mesa)
    }),
    http.post(url('/api/cuenta/mesa/drop'), async () => {
      await esperar()
      if (!mesa) return invalido('No estás jugando ningún evento.')
      if (mesa.enJuego) return invalido('Primero reportá el resultado de tu mesa; después podés dejar el torneo.')
      if (mesa.drop) return invalido('Ya dejaste el torneo.')
      mesa = { ...mesa, drop: true, puedeDrop: false }
      return HttpResponse.json(mesa)
    }),
    http.get(url('/api/eventos/:id/vivo'), async ({ params }) => {
      await esperar()
      const id = Number(params.id)
      if (id !== EN_CURSO.id || !mesa) return HttpResponse.json({ eventoId: id, ronda: null, etiqueta: null, reloj: null, mesas: [] } satisfies Vivo)
      const ultima = DETALLE_EN_CURSO.rondas.at(-1)!
      const otra = ultima.partidos.find((p) => p.resultado === 'EN_JUEGO')!
      const lado = (j: JugadorRef, vidas: number): LadoMesa => ({ jugadorId: j.id, nombre: j.nombre, vidas, games: 0 })
      const vivo: Vivo = {
        eventoId: id, ronda: ultima.ronda, etiqueta: ultima.etiqueta, reloj: mesa.reloj,
        mesas: [
          { mesa: otra.mesa, a: lado(otra.jugadorA, 7), b: lado(otra.jugadorB!, 12),
            enJuego: true, ganadorId: null, gamesGanador: null, gamesPerdedor: null, turnoAdicional: null },
          { mesa: mesa.mesa, a: mesa.yo, b: mesa.rival, enJuego: mesa.enJuego, ganadorId: mesa.ganadorId,
            gamesGanador: mesa.gamesGanador, gamesPerdedor: mesa.gamesPerdedor, turnoAdicional: mesa.turnoAdicional },
          { mesa: null, a: { jugadorId: 803, nombre: 'Eze Bye', vidas: 20, games: 0 }, b: null,
            enJuego: false, ganadorId: 803, gamesGanador: 2, gamesPerdedor: 0, turnoAdicional: null },
        ],
      }
      return HttpResponse.json(vivo)
    }),
  ]
}
