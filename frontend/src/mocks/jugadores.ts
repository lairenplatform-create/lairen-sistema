// Datos de ejemplo de jugadores: perfil, enfrentamientos, buscador y cara a cara.
// Salen de los mismos eventos generados en datos.ts, así todo cierra entre pantallas.

import type {
  Balance, CaraACara, EventoDetalle, EventoJugado, JugadorBusqueda, Partido, PartidoJugador, Perfil, ResultadoPartido,
} from '../api/tipos'
import { normalizar } from '../ui/formato'
import { detalleDeEvento, EVENTOS, NOMBRES, TABLA_GENERAL, TIENDAS } from './datos'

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
        eventoId: d.evento.id, nombre: d.evento.nombre, dia: d.evento.dia, tiendaId: d.evento.tiendaId, tienda: d.evento.tienda,
        ronda: r.ronda, etiquetaRonda: r.etiqueta, mesa: p.mesa,
        rival: p.jugadorA.id === id ? p.jugadorB : p.jugadorA,
        resultado: resultadoPara(p, id), gamesAFavor: null, gamesEnContra: null,
      })
    }
  }
  return lista
}

/** El lunes de la semana de ese día ("2026-11-06" → "2026-11-02"). */
function lunes(dia: string | null) {
  if (!dia) return ''
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7))
  return d.toISOString().slice(0, 10)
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
      eventoId: d.evento.id, tiendaId: d.evento.tiendaId, tienda: d.evento.tienda, dia: d.evento.dia,
      estado: d.evento.estado, posicion: fila.posicion, puntos: fila.puntos, record: fila.record,
      descartadaGeneral: false, tipo: d.evento.tipo, nombre: d.evento.nombre,
      jugaron: d.standing.length, deLiga: false,
    })
  }

  // descarte general (B19): por semana de lunes a domingo; cerrada si terminaron todas sus fechas.
  // Si jugó todas, se descarta la de menos puntos; si faltó a alguna, se descarta la ausencia.
  for (const semana of new Set(historial.map((h) => lunes(h.dia)))) {
    const deLaSemana = EVENTOS.filter((f) => lunes(f.dia) === semana)
    const cerrada = deLaSemana.every((f) => f.estado === 'TERMINADA')
    const jugadas = historial.filter((h) => lunes(h.dia) === semana)
    if (cerrada && jugadas.length === deLaSemana.length) {
      jugadas.reduce((min, h) => (h.puntos < min.puntos ? h : min)).descartadaGeneral = true
    }
  }

  const brutos = historial.reduce((s, h) => s + h.puntos, 0)
  const porTienda = TIENDAS.map((t) => {
    const puntos = historial.filter((h) => h.tiendaId === t.id).reduce((s, h) => s + h.puntos, 0)
    return {
      tiendaId: t.id, tienda: t.nombre, puntosBrutos: puntos,
      porcentaje: brutos === 0 ? null : Math.round((puntos * 1000) / brutos) / 10,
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
    pasesNacional: id === 1 ? ['Clasificado en Liga de verano'] : [],
    pasesConclave: id === 1 ? ['Puesto 1 en Clasificatorio Sur'] : [],
    clasificatorioGratis: id === 1,
    nacional: id === 1 ? { eventoId: 4, evento: 'Nacional 2026', posicion: 5 } : null,
    foto: null, provincia: null, tiendaId: null, verResultados: true, verRivales: true, temporada: 2027,
    ligas: id === 1 ? [{ nombre: 'Liga de verano', tiendas: ['Antigua'], puntos: 21, posicion: 1, ganada: true, desde: '2026-01-06', hasta: '2026-03-10' },
      { nombre: 'Torneo Entretienda', tiendas: ['Magic Dealers', 'Antigua', 'Card Citadel'], puntos: 64, posicion: 3, ganada: false, desde: null, hasta: null }] : [],
  }
}

/** Buscador: sin mayúsculas ni acentos, máximo 20; sin texto, los primeros de la general. */
export function buscarJugadores(texto: string): JugadorBusqueda[] {
  const buscado = normalizar(texto.trim())
  const desde = (id: number) => {
    const fila = TABLA_GENERAL.filas.find((f) => f.jugador.id === id)
    return { id, nombre: NOMBRES[id - 1], posicionGeneral: fila?.posicion ?? null, totalGeneral: fila?.total ?? 0, lugar: id === 1 ? 'CABA, juega en Antigua' : null }
  }
  if (!buscado) return TABLA_GENERAL.filas.slice(0, 20).map((f) => desde(f.jugador.id))
  return NOMBRES.map((_, i) => i + 1).filter((id) => normalizar(NOMBRES[id - 1]).includes(buscado)).map(desde).slice(0, 20)
}

export function caraACara(id: number, rivalId: number): CaraACara {
  const partidos = partidosDe(id).filter((p) => p.rival?.id === rivalId)
  const lado = (j: number, victorias: number) => {
    const fila = TABLA_GENERAL.filas.find((f) => f.jugador.id === j)
    return { jugador: { id: j, nombre: NOMBRES[j - 1] }, victorias, posicionGeneral: fila?.posicion ?? null, totalGeneral: fila?.total ?? 0, lugar: id === 1 ? 'CABA, juega en Antigua' : null }
  }
  return {
    jugador: lado(id, partidos.filter((p) => p.resultado === 'VICTORIA').length),
    rival: lado(rivalId, partidos.filter((p) => p.resultado === 'DERROTA').length),
    empates: partidos.filter((p) => p.resultado === 'EMPATE').length,
    partidos,
  }
}
