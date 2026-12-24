// El reloj de la ronda: 35 minutos de partida y después el tiempo adicional (10 minutos o 6 turnos,
// lo que llegue primero). B9: antes, si el evento los tiene, 5 minutos para ver el mazo rival; en el top
// no hay límite y cuenta para arriba. Usa la hora del servidor para que no importe si el celular está corrido.

import type { Reloj } from '../../api/tipos'
import { mmss, useReloj } from './reloj'

/** "Quedan 21:40", en un renglón. */
function EnLinea({ fase, quedan }: NonNullable<ReturnType<typeof useReloj>>) {
  const texto = { mazo: 'Ver mazo', partida: 'Quedan', adicional: 'Adicional', cumplido: 'Tiempo cumplido', libre: 'Van' }[fase]
  return (
    <span role="timer" className="font-body-md text-body-md text-on-surface-variant">
      {texto}{fase !== 'cumplido' && <> <strong className="font-headline-sm text-2xl leading-6 font-semibold text-primary lining-nums datos">{mmss(quedan)}</strong></>}
    </span>
  )
}

/** El número y abajo en qué parte va: `ronda` ("Ronda 3 de 4", "Semifinales") mientras se juega. */
export function RelojRonda({ reloj, ronda = 'Tiempo de partida', derecha = false, enLinea = false }: { reloj: Reloj | null; ronda?: string; derecha?: boolean | 'md'; enLinea?: boolean }) {
  const estado = useReloj(reloj)
  if (enLinea) return estado && <EnLinea {...estado} />
  const texto = !estado ? `${ronda}, sin empezar`
    : { mazo: 'Para sidear', partida: ronda, adicional: 'Tiempo adicional', cumplido: 'Tiempo cumplido', libre: `${ronda}, sin límite` }[estado.fase]
  const numero = !estado || estado.fase === 'cumplido' ? '00:00' : mmss(estado.quedan)
  const cuenta = !estado || estado.fase === 'cumplido' ? '' : estado.fase === 'libre' ? `: van ${numero}` : `: quedan ${numero}`
  return (
    <div role="timer" aria-label={`${texto}${cuenta}`} className={`flex flex-col ${derecha === 'md' ? 'md:items-end md:text-right' : derecha ? 'items-end text-right' : ''}`}>
      <span className="font-headline-lg text-[34px] md:text-[52px] leading-none font-medium lining-nums datos text-primary">{numero}</span>
      <span className="text-[13px] md:text-[15px] leading-5 whitespace-nowrap text-on-surface-variant">{texto}</span>
    </div>
  )
}
