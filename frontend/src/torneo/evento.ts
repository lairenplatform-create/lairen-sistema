// Ayudas para mostrar un evento (standing y mesas).

import type { Balance, Evento, MejorDe, MiInscripcion, Premio, Ronda, TipoEvento, Vivo } from '../api/tipos'

/** "3-1-0" (victorias-derrotas-empates). Los byes van aparte. */
export function textoRecord(r: Omit<Balance, 'byes'>) {
  return `${r.victorias}-${r.derrotas}-${r.empates}`
}

/** "1" → "Ronda 1" (o "Ronda 1 de 4"); "Top 8" queda igual. */
export function nombreRonda(etiqueta: string, total?: number | null) {
  return /^\d+$/.test(etiqueta) ? `Ronda ${etiqueta}${total ? ` de ${total}` : ''}` : etiqueta
}

export const TIPOS_EVENTO: Record<TipoEvento, string> = {
  TORNEO: 'Torneo',
  COPA: 'Copa',
  REGIONAL: 'Regional',
  CLASIFICATORIO: 'Clasificatorio',
  NACIONAL: 'Nacional',
  WINTER_CUP: 'Winter Cup',
  SUMMER_CUP: 'Summer Cup',
  REPECHAJE: 'Repechaje',
  CONCLAVE: 'Cónclave de Campeones',
}

/** Las fechas de una liga son torneos: al público se le dice "Liga". */
export const tipoDe = (e: Pick<Evento, 'tipo' | 'ligaId'>) => (e.ligaId ? 'Liga' : TIPOS_EVENTO[e.tipo])

/** Los que crea solo el admin. */
export const ESPECIALES: TipoEvento[] = ['COPA', 'REGIONAL', 'CLASIFICATORIO', 'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP', 'CONCLAVE']


/** Games que gana el match en esa ronda (B7): las suizas y el top se juegan a 1 o al mejor de 3. */
/** "1.º" o "5.º a 8.º". */
export function rangoPremio(p: { desde: number; hasta: number }) {
  return p.desde === p.hasta ? `${p.desde}.º` : `${p.desde}.º a ${p.hasta}.º`
}

/** Para quién es un premio del panel: el puesto, el top del juez, o aparte. */
export const paraQuien = ({ desde, hasta, delJuez }: Premio) =>
  desde === null ? 'Aparte' : delJuez && desde === 1 && hasta! > 1 ? `Top ${hasta}` : rangoPremio({ desde, hasta: hasta! })

export function paraGanar(e: { rondasSuizas: number | null; mejorDeSuizo: MejorDe; mejorDeTop: MejorDe }, ronda: number) {
  const corte = e.rondasSuizas !== null && ronda > e.rondasSuizas
  return Math.floor((corte ? e.mejorDeTop : e.mejorDeSuizo) / 2) + 1
}

/** "Torneo, partidos a 1. Top 8, al mejor de 3": cómo se juega, para la cabecera del evento. */
export function comoSeJuega(e: Evento) {
  const partidas = (n: MejorDe) => (n === 1 ? 'a 1' : 'al mejor de 3')
  const top = e.topCut === null ? '' : `. Top ${e.topCut}${e.mejorDeTop !== e.mejorDeSuizo ? `, ${partidas(e.mejorDeTop)}` : ''}`
  // sin formato, el tipo ya va de título
  return `${e.formato ? `${tipoDe(e)}, partidos` : 'Partidos'} ${partidas(e.mejorDeSuizo)}${top}`
}

/** "12 de 24 anotados". */
/** Los que faltan jugar: primero el que se juega ahora y después el más próximo. */
export function porJugar<T extends Pick<Evento, 'estado' | 'inicio'>>(eventos: T[]): T[] {
  const orden = (e: T) => (e.estado === 'EN_CURSO' ? '' : e.inicio ?? '9999')
  return eventos.filter((e) => e.estado !== 'TERMINADA').sort((a, b) => orden(a).localeCompare(orden(b)))
}

/** Si está lleno: "16 de 16, con espera". */
export const estaLleno = (e: Evento) => e.estado === 'PROXIMA' && e.cupo !== null && (e.anotados ?? 0) >= e.cupo

export const textoAnotados = (e: Evento) =>
  e.anotados == null ? null : e.cupo === null ? `${e.anotados} anotados` : `${e.anotados} de ${e.cupo} anotados`

/** Cómo estoy yo en ese evento, o null si no estoy. */
export function miEstado(m: MiInscripcion | undefined) {
  if (!m) return null
  if (m.lugarEspera !== null) return `Estás ${m.lugarEspera}.º en espera`
  return m.evento.pideLista && !m.deckList ? 'Te falta el mazo' : 'Estás anotado'
}

/** Las rondas del top tienen nombre ("Cuartos", "Final"); las suizas, número. */
export const esDelTop = (r: { etiqueta: string }) => !/^\d+$/.test(r.etiqueta)

/** Las rondas con los resultados que ya llegaron en vivo (cada 10 segundos, o 30 si se mira de afuera; el detalle, cada minuto). */
export const conVivo = (rondas: Ronda[], vivo: Vivo | undefined): Ronda[] => rondas.map((r) => (r.ronda !== vivo?.ronda ? r : {
  ...r,
  partidos: r.partidos.map((p) => {
    const m = vivo.mesas.find((x) => x.a.jugadorId === p.jugadorA.id)
    if (!m?.b) return p
    const { ganadorId, gamesGanador, gamesPerdedor } = m
    const resultado = m.enJuego ? 'EN_JUEGO' : ganadorId === null ? 'EMPATE' : ganadorId === p.jugadorA.id ? 'VICTORIA' : 'DERROTA'
    return { ...p, resultado, ganadorId, gamesGanador, gamesPerdedor }
  }),
}))

/** Si lo buscado es el número de esa mesa: "12" o "mesa 12". */
export const esLaMesa = (buscado: string, mesa: number | null) => mesa !== null && buscado.trim().toLowerCase().replace(/^mesa\s+/, '') === String(mesa)

/** ", ronda 3 de 8" o ", cuartos"; vacío si todavía no hay ninguna. */
export const rondaDe = (e: { ronda: string | null; rondasSuizas: number | null }) =>
  !e.ronda ? '' : esDelTop({ etiqueta: e.ronda }) ? `, ${e.ronda.toLowerCase()}` : `, ronda ${e.ronda} de ${e.rondasSuizas}`

/** "40 cartas": suma la cantidad de cada renglón ("4 Carta" o "Carta x4"); los que no tienen (títulos) no cuentan. */
export function cuantasCartas(mazo: string) {
  const total = mazo.split('\n').reduce((n, l) => n + Number(/^\s*(\d+)\s*x?\s+\S/i.exec(l)?.[1] ?? /\sx\s*(\d+)\s*$/i.exec(l)?.[1] ?? 0), 0)
  return total === 1 ? '1 carta' : `${total} cartas`
}
