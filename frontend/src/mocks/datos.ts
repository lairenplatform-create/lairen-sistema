// Datos de ejemplo para desarrollar sin el back (npm run dev:mock) y para los tests.
// Inventados: no son jugadores reales.

import type { Balance, Evento, EventoDetalle, FilaStanding, FilaTabla, JugadorRef, Partido, Premio, Ronda, Tabla, Tienda } from '../api/tipos'

export const TIENDAS: Tienda[] = [
  { id: 1, nombre: 'Magic Dealers', regla: 'DEALERS', diaJuego: 'Lunes',
    direccion: 'Zapiola 2041, C1428 CXC, Cdad. Autónoma de Buenos Aires' },
  { id: 2, nombre: 'Antigua', regla: 'ANTIGUA', diaJuego: 'Martes',
    direccion: 'Av. Cabildo 3652, C1429AAU Cdad. Autónoma de Buenos Aires' },
  { id: 3, nombre: 'Card Citadel', regla: 'CITADEL', diaJuego: 'Viernes',
    direccion: 'Solís 523, C1008 Cdad. Autónoma de Buenos Aires' },
]

export const NOMBRES = [
  'Rodrigo Alarcón', 'Ignacio Valdés', 'Sofía Bravo', 'Cristóbal Morán', 'Matías Ríos', 'Valeria Morales',
  'Guillermo Arancibia', 'Tomás Vera', 'Andrés Soto', 'Felipe Donoso', 'Camila Zúñiga', 'Álvaro Pizarro',
  'Lucía Fernández', 'Diego Méndez', 'Martina Gómez', 'Joaquín Sosa',
]

/** Arma filas con posiciones compartidas cuando empatan en total y promedio (1, 2, 2, 4). */
function filas(datos: [number, number, number | null][]): FilaTabla[] {
  return datos.map(([total, eventos, omw], i) => {
    const anterior = datos[i - 1]
    let posicion = i + 1
    if (anterior && anterior[0] === total && anterior[2] === omw) {
      // misma posición que el anterior
      posicion = datos.findIndex(([t, , o]) => t === total && o === omw) + 1
    }
    return { posicion, jugador: { id: i + 1, nombre: NOMBRES[i] }, eventosJugados: eventos, total, promedioOponente: omw }
  })
}

export const TABLA_GENERAL: Tabla = {
  tiendaId: null, tienda: null, regla: null, provisoria: true,
  filas: filas([
    [36, 9, 0.684], [33, 9, 0.641], [31, 8, 0.618], [28, 9, 0.592], [27, 7, 0.587], [25, 8, 0.573],
    [24, 9, 0.56], [22, 6, 0.549], [21, 7, 0.532], [21, 7, 0.532], [18, 5, 0.51], [15, 6, 0.498],
    [12, 4, 0.47], [9, 3, 0.455], [6, 2, null], [3, 1, 0.4],
  ]),
}

export const TABLAS_TIENDA: Record<number, Tabla> = {
  1: {
    tiendaId: 1, tienda: 'Magic Dealers', regla: 'DEALERS', provisoria: false,
    filas: filas([[16, 3, 0.66], [15, 3, 0.62], [13, 3, 0.6], [12, 2, 0.58], [10, 3, 0.55], [9, 2, 0.5], [7, 2, 0.49], [4, 1, 0.45]]),
  },
  2: {
    tiendaId: 2, tienda: 'Antigua', regla: 'ANTIGUA', provisoria: true,
    filas: filas([[12, 1, 0.7], [12, 1, 0.7], [9, 1, 0.61], [9, 1, 0.57], [6, 1, 0.52], [6, 1, 0.5], [3, 1, null]]),
  },
  3: {
    tiendaId: 3, tienda: 'Card Citadel', regla: 'CITADEL', provisoria: false,
    filas: filas([[15, 3, 0.63], [12, 3, 0.6], [12, 2, 0.58], [9, 3, 0.55], [6, 2, 0.51], [3, 1, 0.44]]),
  },
}

function evento(id: number, tiendaId: number, semana: number, dia: string, estado: Evento['estado']): Evento {
  const tienda = TIENDAS.find((t) => t.id === tiendaId)!
  return {
    id, tiendaId,
    tienda: tienda.nombre, semana, tipo: 'FECHA_LIGA', nombre: null, mejorDeSuizo: 3, mejorDeTop: 3, formato: null, pideLista: false, listaHasta: null, verMazo: false, dia, inicio: `${dia}T22:00:00Z`, estado,
    provisoria: estado !== 'TERMINADA' && estado !== 'NO_JUGADA',
    cupo: estado === 'NO_JUGADA' ? null : 16,
    topCut: estado === 'NO_JUGADA' ? null : 8,
    rondasSuizas: estado === 'NO_JUGADA' || estado === 'PROXIMA' ? null : 4,
  }
}

/** De la más reciente a la más vieja, como las devuelve el back. */
export const EVENTOS: Evento[] = [
  evento(11, 3, 4, '2026-12-04', 'PROXIMA'),
  evento(10, 2, 4, '2026-11-24', 'EN_CURSO'),
  evento(9, 1, 4, '2026-11-23', 'TERMINADA'),
  evento(8, 3, 3, '2026-11-20', 'TERMINADA'),
  evento(7, 2, 3, '2026-11-17', 'TERMINADA'),
  evento(6, 1, 3, '2026-11-16', 'TERMINADA'),
  evento(5, 3, 2, '2026-11-13', 'TERMINADA'),
  evento(4, 2, 2, '2026-11-10', 'NO_JUGADA'),
  evento(3, 1, 2, '2026-11-09', 'TERMINADA'),
  evento(2, 3, 1, '2026-11-06', 'TERMINADA'),
  evento(1, 1, 1, '2026-11-02', 'TERMINADA'),
]

// ------------------------------------------------------------ detalle de eventos

const ref = (i: number): JugadorRef => ({ id: i, nombre: NOMBRES[i - 1] })

/** Pseudoaleatorio con semilla: los mismos datos en cada carga. */
function aleatorio(semilla: number) {
  let a = semilla
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Arma el detalle de un evento como el que devuelve el back: rondas suizas a un partido (1 contra 1),
 * bye si son impares, y el standing con puntos (3 por victoria o bye, 1 por empate) y récord.
 * @param enCurso la última ronda queda con mesas en juego
 */
function generarDetalle(f: Evento, cantidad: number, rondas: number, enCurso: boolean): EventoDetalle {
  const azar = aleatorio(f.id * 7919)
  const ids = Array.from({ length: cantidad }, (_, i) => i + 1)
  const puntos = new Map(ids.map((id) => [id, 0]))
  const record = new Map<number, Balance>(ids.map((id) => [id, { victorias: 0, derrotas: 0, empates: 0, byes: 0 }]))
  const omw = new Map(ids.map((id) => [id, Math.round((0.35 + azar() * 0.35) * 1e4) / 1e4]))
  const sumar = (id: number, campo: keyof Balance, pts: number) => {
    record.get(id)![campo]++
    puntos.set(id, puntos.get(id)! + pts)
  }

  const listaRondas: Ronda[] = []
  for (let r = 1; r <= rondas; r++) {
    const ultima = r === rondas
    const orden = [...ids].sort((a, b) => puntos.get(b)! - puntos.get(a)! || azar() - 0.5)
    const partidos: Partido[] = []
    for (let m = 0; m + 1 < orden.length; m += 2) {
      const [a, b] = [orden[m], orden[m + 1]]
      const base = { mesa: m / 2 + 1, jugadorA: ref(a), jugadorB: ref(b), gamesGanador: null, gamesPerdedor: null }
      if (enCurso && ultima && azar() < 0.6) {
        partidos.push({ ...base, ganadorId: null, resultado: 'EN_JUEGO' })
        continue
      }
      // 10 % empate, el resto gana uno de los dos
      const tirada = azar()
      if (tirada < 0.1) {
        partidos.push({ ...base, ganadorId: null, resultado: 'EMPATE' })
        sumar(a, 'empates', 1)
        sumar(b, 'empates', 1)
      } else if (tirada < 0.55) {
        partidos.push({ ...base, ganadorId: a, resultado: 'VICTORIA' })
        sumar(a, 'victorias', 3)
        sumar(b, 'derrotas', 0)
      } else {
        partidos.push({ ...base, ganadorId: b, resultado: 'DERROTA' })
        sumar(b, 'victorias', 3)
        sumar(a, 'derrotas', 0)
      }
    }
    if (orden.length % 2 === 1) {
      const conBye = orden.at(-1)!
      partidos.push({ mesa: null, jugadorA: ref(conBye), jugadorB: null, ganadorId: conBye, resultado: 'BYE', gamesGanador: null, gamesPerdedor: null })
      sumar(conBye, 'byes', 3)
    }
    listaRondas.push({ ronda: r, etiqueta: String(r), partidos })
  }

  const standing: FilaStanding[] = [...ids]
    .sort((a, b) => puntos.get(b)! - puntos.get(a)! || omw.get(b)! - omw.get(a)!)
    .map((id, i) => ({ posicion: i + 1, jugador: ref(id), puntos: puntos.get(id)!, datoOponente: omw.get(id)!, record: record.get(id)!, subtipos: null,
      premios: f.estado === 'TERMINADA' ? premiosDe(f).filter((p) => p.desde !== null && p.desde <= i + 1 && i + 1 <= p.hasta!).slice(0, 1).map((p) => p.descripcion) : [],
      descalificado: false }))

  return { evento: f, rondaActual: rondas, standing, rondas: listaRondas, premios: premiosDe(f) }
}

/** Premios de ejemplo: Dealers da crédito y Citadel sobres; Antigua no cargó. */
export const PREMIOS_POR_TIENDA: Record<number, Premio[]> = {
  1: [
    { id: 1, desde: 1, hasta: 1, delJuez: false, jugador: null, descripcion: '$20.000 en crédito de la tienda' },
    { id: 2, desde: 2, hasta: 2, delJuez: false, jugador: null, descripcion: '$12.000 en crédito de la tienda' },
    { id: 3, desde: 3, hasta: 3, delJuez: false, jugador: null, descripcion: '$8.000 en crédito de la tienda' },
    { id: 4, desde: 4, hasta: 4, delJuez: false, jugador: null, descripcion: '$5.000 en crédito de la tienda' },
  ],
  3: [
    { id: 5, desde: 1, hasta: 1, delJuez: false, jugador: null, descripcion: '6 sobres' },
    { id: 6, desde: 2, hasta: 2, delJuez: false, jugador: null, descripcion: '4 sobres' },
    { id: 7, desde: 3, hasta: 3, delJuez: false, jugador: null, descripcion: '2 sobres' },
    { id: 8, desde: 4, hasta: 4, delJuez: false, jugador: null, descripcion: '1 sobre' },
  ],
}

const premiosDe = (f: Evento): Premio[] => (f.estado === 'NO_JUGADA' ? [] : PREMIOS_POR_TIENDA[f.tiendaId] ?? [])

/** Detalle de cualquier evento de los datos de ejemplo (undefined si no existe). */
export function detalleDeEvento(id: number): EventoDetalle | undefined {
  const f = EVENTOS.find((x) => x.id === id)
  if (!f) return undefined
  if (f.estado === 'NO_JUGADA' || f.estado === 'PROXIMA') return { evento: f, rondaActual: null, standing: [], rondas: [], premios: premiosDe(f) }
  if (f.estado === 'EN_CURSO') return generarDetalle(f, 15, 3, true)
  return generarDetalle(f, 12 + (f.id % 4), 4, false)
}

export const DETALLE_EN_CURSO: EventoDetalle = detalleDeEvento(EVENTOS.find((f) => f.estado === 'EN_CURSO')!.id)!
