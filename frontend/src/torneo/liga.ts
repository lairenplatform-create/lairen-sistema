import type { CadaCuanto, EstadoEvento, Liga, PuntosDeFecha, ReglasLiga, TablaLiga } from '../api/tipos'

/** B16: las reglas de la liga en palabras, una por línea. Las que valen 0 no se usan y no se nombran. */
export function textoReglas(r: ReglasLiga): string[] {
  const t = [`Ganar ${r.victoria}, empatar ${r.empate} y perder ${r.derrota} por partida`]
  if (r.asistencia) t.push(`${r.asistencia} por jugar la fecha`)
  if (r.extraGanador) t.push(`${r.extraGanador} extra al primero de cada fecha`)
  if (r.descartes) t.push(r.descartes === 1 ? 'No cuenta la peor fecha' : `No cuentan las ${r.descartes} peores fechas`)
  return t
}

/** B17: qué tipo de liga es, en pocas palabras. */
export const tipoLiga = (l: { oficial: boolean; paseNacional: boolean }) =>
  `${l.oficial ? 'Oficial · 8 fechas' : 'De tienda'}${l.paseNacional ? ' · da pase al Nacional' : ''}`

export const REGLAS_POR_DEFECTO: ReglasLiga = { victoria: 3, empate: 1, derrota: 0, descartes: 0, asistencia: 0, extraGanador: 0 }

/** "Fecha 4 de 8", "Fecha 7 de 8, se juega ahora" o "Todavía no arrancó". Las que no son oficiales no dicen de cuántas. */
export function textoFecha(l: Pick<Liga, 'fechas' | 'oficial' | 'cerrada'>) {
  if (l.cerrada) return 'Terminada'
  const jugadas = l.fechas.filter((f) => f.estado === 'TERMINADA').length
  const ahora = l.fechas.some((f) => f.estado === 'EN_CURSO')
  if (!jugadas && !ahora) return 'Todavía no arrancó'
  return `Fecha ${jugadas + (ahora ? 1 : 0)}${l.oficial ? ' de 8' : ''}${ahora ? ', se juega ahora' : ''}`
}

/** Las reglas en un renglón: "3 por ganar, 1 por empatar, 0 por perder. Cuentan todas las fechas." */
export const comoSuma = (r: ReglasLiga) => [
  `${r.victoria} por ganar, ${r.empate} por empatar, ${r.derrota} por perder.`,
  !r.descartes ? 'Cuentan todas las fechas.' : r.descartes === 1 ? 'No cuenta la peor fecha.' : `No cuentan las ${r.descartes} peores fechas.`,
  r.asistencia && `Suma ${puntos(r.asistencia)} por asistir.`,
  r.extraGanador && `Suma ${puntos(r.extraGanador)} más quien gana la fecha.`,
].filter(Boolean).join(' ')

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** El día de la fecha siguiente: una o dos semanas después o, por mes, el mismo día de la semana (el segundo viernes). */
export function diaSiguiente(dia: string, cada: CadaCuanto) {
  const d = new Date(`${dia}T12:00:00`)
  if (cada !== 'MES') {
    d.setDate(d.getDate() + (cada === 'SEMANA' ? 7 : 14))
    return iso(d)
  }
  const cual = Math.ceil(d.getDate() / 7)
  const otro = new Date(d.getFullYear(), d.getMonth() + 1, 1, 12)
  const mes = otro.getMonth()
  otro.setDate(1 + ((d.getDay() - otro.getDay() + 7) % 7) + (cual - 1) * 7)
  if (otro.getMonth() !== mes) otro.setDate(otro.getDate() - 7) // no tiene un quinto viernes: el último
  return iso(otro)
}

export function diasDeLiga(primero: string, cada: CadaCuanto, cantidad: number) {
  const dias = [primero]
  while (dias.length < cantidad) dias.push(diaSiguiente(dias[dias.length - 1], cada))
  return dias
}

/** Las mismas reglas, con el número adelante. Sin reglas propias, las de siempre: 3, 1 y 0. */
export function reglasEnNumeros(r?: ReglasLiga): [string, string][] {
  const { victoria, empate, derrota, asistencia, extraGanador, descartes } = r ?? REGLAS_POR_DEFECTO
  const t: [string, string][] = [[`${victoria}`, 'Por cada partido que ganás.'], [`${empate}`, 'Por cada empate.'],
    ...(derrota ? [[`${derrota}`, 'Por cada partido que perdés.'], ['0', 'Si faltás a una fecha.']] as [string, string][]
      : [['0', 'Si perdés o si faltás a una fecha.']] as [string, string][])]
  if (asistencia) t.push([`+${asistencia}`, 'Por jugar la fecha.'])
  if (extraGanador) t.push([`+${extraGanador}`, 'Al primero de cada fecha.'])
  if (r) t.push(descartes ? [`−${descartes}`, descartes === 1 ? 'Tu peor fecha no cuenta.' : `Tus ${descartes} peores fechas no cuentan.`] : ['✓', 'Cuentan todas las fechas.'])
  return t
}

export const puntos = (n: number) => `${n} ${Math.abs(n) === 1 ? 'punto' : 'puntos'}`

/** "Magic Dealers, Antigua y Card Citadel", sin repetidos. */
export const enFila = (nombres: string[]) => [...new Set(nombres)].join(', ').replace(/, ([^,]+)$/, ' y $1')

/** Un jugador en la tabla de una liga, con lo que sumó en cada fecha. */
export interface Renglon {
  posicion: number
  id: number | null
  nombre: string
  fechas: number
  puntos: number
  detalle: { rotulo: string; valor: string; fuera: boolean }[]
}

/** Una fecha de la liga y cómo salieron. */
export interface FechaLiga {
  eventoId: number
  titulo: string
  grupo?: string
  inicio: string | null
  estado: EstadoEvento
  puestos: { posicion: number; nombre: string; puntos: number }[]
}

export const puntosEn = (e: PuntosDeFecha, rotulo: string) => ({ rotulo, valor: e.puntos === null ? 'Faltó' : `${e.puntos}`, fuera: e.descartada })

/** Las filas de la tabla; cerrada la liga, los puestos y puntos son los que quedaron guardados. */
export function renglonesDe({ liga, filas, finales, ajustes }: TablaLiga): Renglon[] {
  const nro = new Map(liga.fechas.map((f, i) => [f.id, i + 1]))
  const detalle = (id: number | null) => {
    const ajuste = ajustes.filter((a) => a.jugadorId === id).reduce((s, a) => s + a.puntos, 0)
    return [...(filas.find((f) => f.jugadorId === id)?.eventos ?? []).map((e) => puntosEn(e, `Fecha ${nro.get(e.eventoId)}`)),
      ...(ajuste ? [{ rotulo: 'Ajuste', valor: `${ajuste > 0 ? '+' : ''}${ajuste}`, fuera: false }] : [])]
  }
  return liga.cerrada
    ? finales.map((f) => ({ posicion: f.posicion, id: f.jugadorId, nombre: f.nombre, fechas: f.fechasJugadas, puntos: f.total, detalle: detalle(f.jugadorId) }))
    : filas.map((f) => ({ posicion: f.posicion, id: f.jugadorId, nombre: f.nombre, fechas: f.eventosJugados, puntos: f.total, detalle: detalle(f.jugadorId) }))
}

export const fechasDe = ({ liga, filas }: TablaLiga): FechaLiga[] => liga.fechas.map((f, i) => ({
  eventoId: f.id, titulo: `Fecha ${i + 1}`, inicio: f.inicio, estado: f.estado,
  puestos: filas.flatMap((j) => j.eventos.filter((e) => e.eventoId === f.id && e.posicion !== null)
    .map((e) => ({ posicion: e.posicion!, nombre: j.nombre, puntos: e.valor }))).sort((a, b) => a.posicion - b.posicion),
}))

/** "Le sacás 5 a Ana", "A 2 de Paula" o "Igualado con Bruno": contra el que tengo al lado en la tabla. */
export function comoVoy(filas: Renglon[], mia: Renglon) {
  const i = filas.indexOf(mia)
  const otro = filas[i === 0 ? 1 : i - 1]
  if (!otro) return ''
  const dif = Math.abs(otro.puntos - mia.puntos)
  return dif === 0 ? `Igualado con ${otro.nombre}` : i === 0 ? `Le sacás ${dif} a ${otro.nombre}` : `A ${dif} de ${otro.nombre}`
}
