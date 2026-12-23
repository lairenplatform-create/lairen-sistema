// Lo que se escribe al crear un evento: la fecha a mano y los premios por puesto.

import type { PremioTienda } from '../api/tipos'

const dos = (n: number | string) => String(n).padStart(2, '0')

/** "19/12/2026", "19-12" o "19.12.26" → "2026-12-19"; sin año, la próxima vez que cae. Vacío si no es una fecha. */
export function leerDia(texto: string, hoy: string) {
  const partes = /^(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?$/.exec(texto.trim())
  if (!partes) return ''
  const mesDia = `${dos(partes[2])}-${dos(partes[1])}`
  const este = Number(hoy.slice(0, 4))
  const anio = partes[3] ? (partes[3].length === 2 ? `20${partes[3]}` : partes[3]) : `${este}-${mesDia}` < hoy ? este + 1 : este
  const d = new Date(Number(anio), Number(partes[2]) - 1, Number(partes[1]))
  return d.getMonth() + 1 === Number(partes[2]) ? `${anio}-${mesDia}` : ''
}

/** Un renglón de premios: "1" a "4" es ese puesto; "t8", hasta el 8.º; "otro", hasta el que se escriba. */
export interface RenglonPremio { para: string; hasta: string; texto: string }

export const hastaDe = (p: RenglonPremio) => Number(p.para === 'otro' ? p.hasta : p.para.replace('t', ''))

/** De mejor a peor; los rangos arrancan después del premio anterior. */
export function premiosDe(renglones: RenglonPremio[]): PremioTienda[] {
  const orden = renglones.filter((p) => p.texto.trim()).sort((a, b) => hastaDe(a) - hastaDe(b))
  return orden.map((p, i) => ({
    desde: /^\d+$/.test(p.para) ? hastaDe(p) : (i ? hastaDe(orden[i - 1]) : 0) + 1, hasta: hastaDe(p), descripcion: p.texto.trim(),
  }))
}

export function errorPremios(renglones: RenglonPremio[]) {
  const puestos = renglones.filter((p) => p.texto.trim()).map(hastaDe)
  if (puestos.some((n) => !Number.isInteger(n) || n < 1)) return 'Escribí hasta qué puesto llega el premio.'
  return new Set(puestos).size < puestos.length ? 'Hay dos premios para el mismo puesto.' : ''
}

export function renglonDe({ desde, hasta, descripcion }: PremioTienda): RenglonPremio {
  const para = desde === hasta && hasta <= 4 ? `${hasta}` : [4, 8, 16, 32].includes(hasta) ? `t${hasta}` : 'otro'
  return { para, hasta: para === 'otro' ? `${hasta}` : '', texto: descripcion }
}

/** El que se propone al agregar otro. */
export function siguientePremio(renglones: RenglonPremio[]): RenglonPremio {
  const tope = Math.max(0, ...renglones.map((p) => hastaDe(p) || 0))
  return { para: ['1', '2', '3', 't8', 't16', 't32'].find((k) => Number(k.replace('t', '')) > tope) ?? 'otro', hasta: '', texto: '' }
}
