// Los horarios de una tienda se guardan por día; en el formulario y en la página se ven de corrido: "Martes a viernes, 14:00 a 22:00".

import type { Horario } from '../api/tipos'
import { DIAS } from './tiendas'

/** De un día a otro, con su horario. Horas "HH:mm", vacías si falta. */
export interface Rango { desde: string; hasta: string; abre: string; cierra: string }

const hora = (h: string | null) => h?.slice(0, 5) ?? ''

/** Junta los días seguidos con el mismo horario. */
export function enRangos(horarios: Horario[]): Rango[] {
  const rangos: Rango[] = []
  for (const h of horarios) {
    const r = rangos.at(-1)
    if (r && r.abre === hora(h.desde) && r.cierra === hora(h.hasta) && DIAS.indexOf(h.dia) === DIAS.indexOf(r.hasta) + 1) r.hasta = h.dia
    else rangos.push({ desde: h.dia, hasta: h.dia, abre: hora(h.desde), cierra: hora(h.hasta) })
  }
  return rangos
}

/** Un renglón por día; "Viernes a lunes" da la vuelta a la semana. */
export const porDia = (rangos: Rango[]): Horario[] => rangos.flatMap((r) => {
  const [a, b] = [DIAS.indexOf(r.desde), DIAS.indexOf(r.hasta)]
  return Array.from({ length: ((b - a + 7) % 7) + 1 }, (_, i) => ({ dia: DIAS[(a + i) % 7], desde: r.abre, hasta: r.cierra }))
})

/** "Martes a viernes", "Sábado y domingo", "Lunes". */
export function textoDias({ desde, hasta }: Rango) {
  if (desde === hasta) return desde
  return `${desde} ${(DIAS.indexOf(hasta) - DIAS.indexOf(desde) + 7) % 7 === 1 ? 'y' : 'a'} ${hasta.toLowerCase()}`
}

export const textoHoras = (r: Rango) => (r.cierra ? `${r.abre} a ${r.cierra}` : `desde las ${r.abre}`)
