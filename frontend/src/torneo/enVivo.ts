import type { MesaVivo, MiMesa } from '../api/tipos'

// Cada cuánto pregunta cada uno en un torneo en vivo: mi partida mientras la juego, el que espera la ronda que sigue
// y el que ya no juega o mira de afuera. Con cientos de celulares, de esto depende que el servidor aguante.
const MI_PARTIDA_MS = 3_000
const ESPERANDO_MS = 10_000
const DE_AFUERA_MS = 30_000

export function cadaCuantoMiMesa(m: MiMesa | null | undefined) {
  if (m?.enJuego && m.rival) return MI_PARTIDA_MS
  const eliminado = m?.corte && !m.enJuego && m.ganadorId !== m.yo.jugadorId
  return m?.drop || eliminado ? DE_AFUERA_MS : ESPERANDO_MS
}

/** En mi ronda (o antes de la primera), cada 10 segundos; si mi mesa ya no está entre las que se juegan, cada 30. */
export const cadaCuantoVivo = (mesas: MesaVivo[], yo: number | null | undefined) =>
  (!mesas.length || (yo && mesas.some((m) => m.a.jugadorId === yo || m.b?.jugadorId === yo)) ? ESPERANDO_MS : DE_AFUERA_MS)
