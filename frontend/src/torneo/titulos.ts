// Lo que ganó un jugador, con su trofeo y cómo se nombra en la vitrina.

import type { EventoJugado } from '../api/tipos'
import { diaMes } from '../ui/formato'

export interface Titulo {
  eventoId: number
  trofeo: 'nacional' | 'clasificatorio' | 'copa' | 'torneo' | 'liga'
  nombre: string
  /** "Fecha 2" o "13 oct", sin el año. */
  corto: string
  edicion: string
}

const TROFEOS = ['nacional', 'clasificatorio', 'copa', 'torneo'] as const

function tituloDe(h: EventoJugado): Titulo {
  const trofeo = h.deLiga ? 'liga' : TROFEOS.find((t) => t.toUpperCase() === h.tipo) ?? 'torneo'
  const [nombre, fecha] = h.nombre.split(', ')
  if (!h.deLiga || !fecha) return { eventoId: h.eventoId, trofeo, nombre: h.nombre, corto: diaMes(h.dia), edicion: diaMes(h.dia, true) }
  const corto = fecha.charAt(0).toUpperCase() + fecha.slice(1)
  return { eventoId: h.eventoId, trofeo, nombre, corto, edicion: h.dia ? `${corto}, ${h.dia.slice(0, 4)}` : corto }
}

/** Los torneos ganados (primero los más importantes) y las fechas de liga ganadas. */
export function titulosDe(historial: EventoJugado[]) {
  const ganados = historial.filter((h) => h.estado === 'TERMINADA' && h.posicion === 1).map(tituloDe)
  const torneos = ganados.filter((t) => t.trofeo !== 'liga')
  return {
    torneos: TROFEOS.flatMap((trofeo) => torneos.filter((t) => t.trofeo === trofeo)),
    ligas: ganados.filter((t) => t.trofeo === 'liga'),
  }
}

export const cuantas = (n: number, uno: string, varios: string) => (n ? `${n} ${n === 1 ? uno : varios}` : '')
/** "5 torneos y 2 fechas de liga", sin los que están en cero. */
export const unir = (partes: string[]) => partes.filter(Boolean).join(' y ')
