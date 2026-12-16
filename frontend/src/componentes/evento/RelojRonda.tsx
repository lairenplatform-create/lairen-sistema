// El reloj de la ronda: 35 minutos de partida y después el tiempo adicional (10 minutos o 6 turnos,
// lo que llegue primero). B9: antes, si el evento los tiene, 5 minutos para ver el mazo rival; en el top
// no hay límite y cuenta para arriba. Usa la hora del servidor para que no importe si el celular está corrido.

import type { Reloj } from '../../api/tipos'
import { Icono } from '../../ui/Icono'
import { mmss, useReloj } from './reloj'

/** El reloj grande (en "Mi mesa" y en la vista en vivo). */
export function RelojRonda({ reloj, compacto = false }: { reloj: Reloj | null; compacto?: boolean }) {
  const estado = useReloj(reloj)
  if (!estado) {
    return compacto ? null : (
      <p className="flex items-center gap-2 font-body-md text-body-md text-outline">
        <Icono nombre="timer_off" className="text-[20px]" /> El juez todavía no largó el tiempo.
      </p>
    )
  }
  const { fase, quedan } = estado
  const texto = { mazo: 'Ver mazo rival y sidear', partida: 'Tiempo de partida', adicional: 'Tiempo adicional · o 6 turnos',
    cumplido: 'Tiempo cumplido', libre: 'Top · sin límite' }[fase]
  const cuenta = fase === 'cumplido' ? '' : fase === 'libre' ? `: van ${mmss(quedan)}` : `: quedan ${mmss(quedan)}`
  return (
    <div role="timer" aria-label={`${texto}${cuenta}`}
      className={`flex items-center gap-space-sm ${fase === 'partida' || fase === 'libre' ? 'text-on-surface' : 'text-secondary'}`}>
      <Icono nombre={fase === 'cumplido' ? 'alarm' : 'timer'} className={compacto ? 'text-[20px]' : 'text-[28px]'} />
      {fase !== 'cumplido' && (
        <span className={`tabular-nums font-headline-sm ${compacto ? 'text-title-md' : 'text-headline-md'}`}>{mmss(quedan)}</span>
      )}
      <span className="font-label-sm text-label-sm uppercase tracking-widest">{texto}</span>
    </div>
  )
}
