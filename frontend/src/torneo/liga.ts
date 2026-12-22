import type { Liga, ReglasLiga } from '../api/tipos'

/** B16: las reglas de la liga en palabras, una por línea. Las que valen 0 no se usan y no se nombran. */
export function textoReglas(r: ReglasLiga): string[] {
  const t = [`Ganar ${r.victoria}, empatar ${r.empate} y perder ${r.derrota} por partida`]
  if (r.asistencia) t.push(`${r.asistencia} por jugar la fecha`)
  if (r.extraGanador) t.push(`${r.extraGanador} extra al primero de cada fecha`)
  if (r.descartes) t.push(r.descartes === 1 ? 'No cuenta la peor fecha' : `No cuentan las ${r.descartes} peores fechas`)
  return t
}

/** B17: qué tipo de liga es, en pocas palabras. */
export const tipoLiga = (l: { oficial: boolean; paseNacional: boolean; clasifican: number | null }) =>
  `${l.oficial ? 'Oficial · 8 fechas' : 'De tienda'}${l.paseNacional ? ` · da pase al Nacional (clasifican ${l.clasifican})` : ''}`

export const REGLAS_POR_DEFECTO: ReglasLiga = { victoria: 3, empate: 1, derrota: 0, descartes: 0, asistencia: 0, extraGanador: 0 }

/** "Fecha 4 de 8", "Fecha 7 de 8, se juega ahora" o "Todavía no arrancó". Las que no son oficiales no dicen de cuántas. */
export function textoFecha(l: Pick<Liga, 'fechas' | 'oficial' | 'cerrada'>) {
  if (l.cerrada) return 'Terminada'
  const jugadas = l.fechas.filter((f) => f.estado === 'TERMINADA').length
  const ahora = l.fechas.some((f) => f.estado === 'EN_CURSO')
  if (!jugadas && !ahora) return 'Todavía no arrancó'
  return `Fecha ${jugadas + (ahora ? 1 : 0)}${l.oficial ? ' de 8' : ''}${ahora ? ', se juega ahora' : ''}`
}
