// Cuenta regresiva del reloj de la ronda (ver RelojRonda).

import { useEffect, useState } from 'react'
import type { Reloj } from '../../api/tipos'

export type FaseReloj = 'partida' | 'adicional' | 'cumplido'

/**
 * Fase y segundos que quedan, actualizado cada segundo. Usa la hora del servidor (la diferencia con
 * el celular se mide al llegar la respuesta), así no importa si el reloj del celular está corrido.
 */
export function useReloj(reloj: Reloj | null) {
  const [ahora, setAhora] = useState<number | null>(null)
  useEffect(() => {
    if (!reloj) return
    const desfase = new Date(reloj.ahora).getTime() - Date.now()
    const tick = () => setAhora(Date.now() + desfase)
    const primero = setTimeout(tick, 0)
    const id = setInterval(tick, 1_000)
    return () => { clearTimeout(primero); clearInterval(id) }
  }, [reloj])
  if (!reloj) return null
  const t = ahora ?? new Date(reloj.ahora).getTime()
  const finPartida = new Date(reloj.finPartida).getTime()
  const finAdicional = new Date(reloj.finAdicional).getTime()
  const fase: FaseReloj = t < finPartida ? 'partida' : t < finAdicional ? 'adicional' : 'cumplido'
  const quedan = Math.max(0, Math.ceil(((fase === 'partida' ? finPartida : finAdicional) - t) / 1_000))
  return { fase, quedan }
}

/** 125 → "2:05". */
export function mmss(segundos: number) {
  return `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`
}
