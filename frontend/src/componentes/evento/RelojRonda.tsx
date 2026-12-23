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

/** El reloj de la ronda: el número y abajo en qué parte va. `derecha` lo alinea a ese lado en la compu. */
export function RelojRonda({ reloj, derecha = false, centrado = false, enLinea = false }: { reloj: Reloj | null; derecha?: boolean; centrado?: boolean; enLinea?: boolean }) {
  const estado = useReloj(reloj)
  if (enLinea) return estado && <EnLinea {...estado} />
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
