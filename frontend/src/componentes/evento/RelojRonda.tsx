// El reloj de la ronda: 35 minutos de partida y después el tiempo adicional (10 minutos o 6 turnos,
// lo que llegue primero). B9: antes, si el evento los tiene, 5 minutos para ver el mazo rival; en el top
// no hay límite y cuenta para arriba. Usa la hora del servidor para que no importe si el celular está corrido.

import type { Reloj } from '../../api/tipos'
import { mmss, useReloj } from './reloj'

/** El reloj de la ronda: el número y abajo en qué parte va. `derecha` lo alinea a ese lado en la compu. */
export function RelojRonda({ reloj, derecha = false, centrado = false }: { reloj: Reloj | null; derecha?: boolean; centrado?: boolean }) {
  const estado = useReloj(reloj)
  if (!estado) {
    return <p className={`font-body-sm text-body-sm text-outline ${centrado ? 'text-center' : ''}`}>El juez todavía no largó el tiempo.</p>
  }
  const { fase, quedan } = estado
  const texto = { mazo: 'Ver mazo rival y sidear', partida: 'Tiempo de partida', adicional: 'Tiempo adicional · o 6 turnos',
    cumplido: 'Tiempo cumplido', libre: 'Top · sin límite' }[fase]
  const cuenta = fase === 'cumplido' ? '' : fase === 'libre' ? `: van ${mmss(quedan)}` : `: quedan ${mmss(quedan)}`
  return (
    <div role="timer" aria-label={`${texto}${cuenta}`} className={`flex flex-col ${centrado ? 'items-center' : derecha ? 'md:items-end' : ''}`}>
      <span className={`font-headline-lg text-[40px] leading-none lining-nums datos ${fase === 'partida' || fase === 'libre' ? centrado ? 'text-on-surface' : 'text-primary' : 'text-error'}`}>
        {fase === 'cumplido' ? '0:00' : mmss(quedan)}
      </span>
      <span className="font-body-sm text-body-sm text-on-surface-variant">{texto}</span>
    </div>
  )
}
