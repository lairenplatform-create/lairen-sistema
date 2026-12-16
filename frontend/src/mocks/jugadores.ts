// Datos de ejemplo de jugadores: perfil, enfrentamientos, buscador y cara a cara.
// Salen de los mismos eventos generados en datos.ts, así todo cierra entre pantallas.

import type {
  Balance, CaraACara, EventoDetalle, EventoJugado, JugadorBusqueda, Partido, PartidoJugador, Perfil, ResultadoPartido,
} from '../api/tipos'
import { detalleDeEvento, EVENTOS, NOMBRES, TABLA_GENERAL, TABLAS_TIENDA, TIENDAS } from './datos'

/** Eventos con resultados (terminados y en curso), del más reciente al más viejo. */
function detallesJugados(): EventoDetalle[] {
  return EVENTOS.filter((f) => f.estado === 'TERMINADA' || f.estado === 'EN_CURSO').map((f) => detalleDeEvento(f.id)!)
}

function resultadoPara(p: Partido, id: number): ResultadoPartido {
  if (p.resultado === 'BYE' || p.resultado === 'EN_JUEGO' || p.resultado === 'EMPATE') return p.resultado
  return p.ganadorId === id ? 'VICTORIA' : 'DERROTA'
}

function balanceDe(partidos: PartidoJugador[]): Balance {
  const b = { victorias: 0, derrotas: 0, empates: 0, byes: 0 }
  for (const p of partidos) {
    if (p.resultado === 'VICTORIA') b.victorias++
    else if (p.resultado === 'DERROTA') b.derrotas++
    else if (p.resultado === 'EMPATE') b.empates++
    else if (p.resultado === 'BYE') b.byes++
  }
  return b
}

export function existeJugador(id: number) {
  return Number.isInteger(id) && id >= 1 && id <= NOMBRES.length
}

/** Enfrentamientos del jugador, del más reciente al más viejo. */
export function partidosDe(id: number, filtros: { tienda?: number; evento?: number } = {}): PartidoJugador[] {
  const lista: PartidoJugador[] = []
  for (const d of detallesJugados()) {
    if (filtros.tienda && d.evento.tiendaId !== filtros.tienda) continue
    if (filtros.evento && d.evento.id !== filtros.evento) continue
    for (const r of [...d.rondas].reverse()) {
      const p = r.partidos.find((x) => x.jugadorA.id === id || x.jugadorB?.id === id)
      if (!p) continue
      lista.push({
        eventoId: d.evento.id, semana: d.evento.semana, nombre: d.evento.nombre, tiendaId: d.evento.tiendaId, tienda: d.evento.tienda,
        ronda: r.ronda, etiquetaRonda: r.etiqueta, mesa: p.mesa,
        rival: p.jugadorA.id === id ? p.jugadorB : p.jugadorA,
        resultado: resultadoPara(p, id), gamesAFavor: null, gamesEnContra: null,
      })
    }
  }
  return lista
}

export function perfilDe(id: number): Perfil | undefined {
  if (!existeJugador(id)) return undefined
  const detalles = detallesJugados()

  // historial: los eventos donde aparece en el standing
  const historial: EventoJugado[] = []
  for (const d of detalles) {
    const fila = d.standing.find((s) => s.jugador.id === id)
    if (!fila) continue
    historial.push({
      eventoId: d.evento.id, semana: d.evento.semana, tiendaId: d.evento.tiendaId, tienda: d.evento.tienda, dia: d.evento.dia,
      estado: d.evento.estado, posicion: fila.posicion, puntos: fila.puntos, record: fila.record,
      descartadaGeneral: false, tipo: d.evento.tipo, nombre: d.evento.nombre,
    })
  }

  // descarte general: en las semanas cerradas, el evento con menos puntos (si jugó las 3; si no, se descarta la ausencia)
  for (const semana of new Set(historial.map((h) => h.semana))) {
    const deLaSemana = EVENTOS.filter((f) => f.semana === semana)
    const cerrada = deLaSemana.length === 3 && deLaSemana.every((f) => f.estado === 'TERMINADA' || f.estado === 'NO_JUGADA')
    const jugadas = historial.filter((h) => h.semana === semana)
    if (cerrada && jugadas.length === 3) {
      jugadas.reduce((min, h) => (h.puntos < min.puntos ? h : min)).descartadaGeneral = true
    }
  }

  const brutos = historial.reduce((s, h) => s + h.puntos, 0)
  const porTienda = TIENDAS.map((t) => {
    const puntos = historial.filter((h) => h.tiendaId === t.id).reduce((s, h) => s + h.puntos, 0)
    const fila = TABLAS_TIENDA[t.id]?.filas.find((f) => f.jugador.id === id)
    return {
      tiendaId: t.id, tienda: t.nombre, puntosBrutos: puntos,
      porcentaje: brutos === 0 ? null : Math.round((puntos * 1000) / brutos) / 10,
      totalTabla: fila?.total ?? 0, posicionTabla: fila?.posicion ?? null,
    }
  })

  const record = balanceDe(partidosDe(id))
  const jugados = record.victorias + record.derrotas + record.empates
  const general = TABLA_GENERAL.filas.find((f) => f.jugador.id === id)

  return {
    id, nombre: NOMBRES[id - 1],
    posicionGeneral: historial.length ? (general?.posicion ?? null) : null,
    // el total y la posición, los de la tabla general de ejemplo, para que coincidan con Inicio
    totalGeneral: general?.total ?? historial.filter((h) => !h.descartadaGeneral).reduce((s, h) => s + h.puntos, 0),
    promedioOponente: general?.promedioOponente ?? null,
    eventosJugados: historial.length,
    eventosDisputados: detalles.length,
    record,
    porcentajeVictorias: jugados === 0 ? null : Math.round((record.victorias * 1000) / jugados) / 10,
    porTienda,
    historial,
  }
}

/** Buscador: sin mayúsculas ni acentos, máximo 20; sin texto, los primeros de la general. */
export function buscarJugadores(texto: string): JugadorBusqueda[] {
  const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const buscado = normalizar(texto.trim())
  const desde = (id: number) => {
    const fila = TABLA_GENERAL.filas.find((f) => f.jugador.id === id)
    return { id, nombre: NOMBRES[id - 1], posicionGeneral: fila?.posicion ?? null, totalGeneral: fila?.total ?? 0 }
  }
  if (!buscado) return TABLA_GENERAL.filas.slice(0, 20).map((f) => desde(f.jugador.id))
  return NOMBRES.map((_, i) => i + 1).filter((id) => normalizar(NOMBRES[id - 1]).includes(buscado)).map(desde).slice(0, 20)
}

export function caraACara(id: number, rivalId: number): CaraACara {
  const partidos = partidosDe(id).filter((p) => p.rival?.id === rivalId)
  const lado = (j: number, victorias: number) => {
    const fila = TABLA_GENERAL.filas.find((f) => f.jugador.id === j)
    return { jugador: { id: j, nombre: NOMBRES[j - 1] }, victorias, posicionGeneral: fila?.posicion ?? null, totalGeneral: fila?.total ?? 0 }
  }
  return {
    jugador: lado(id, partidos.filter((p) => p.resultado === 'VICTORIA').length),
    rival: lado(rivalId, partidos.filter((p) => p.resultado === 'DERROTA').length),
    empates: partidos.filter((p) => p.resultado === 'EMPATE').length,
    partidos,
  }
}
