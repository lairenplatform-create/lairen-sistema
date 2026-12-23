// Cuenta regresiva del reloj de la ronda (ver RelojRonda).

import { useEffect, useState } from 'react'
import type { Reloj, Rondas } from '../../api/tipos'

type FaseReloj = 'mazo' | 'partida' | 'adicional' | 'cumplido' | 'libre'

/**
 * Fase y segundos que quedan (en el top, 'libre': los que lleva), actualizado cada segundo. Usa la hora del servidor (la diferencia con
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
  const t = reloj.pausa ? new Date(reloj.pausa).getTime() : ahora ?? new Date(reloj.ahora).getTime()
  const finMazo = reloj.finMazo ? new Date(reloj.finMazo).getTime() : null
  if (finMazo !== null && t < finMazo) return { fase: 'mazo' as FaseReloj, quedan: Math.ceil((finMazo - t) / 1_000) }
  if (!reloj.finPartida || !reloj.finAdicional) { // top: sin límite, cuenta para arriba
    return { fase: 'libre' as FaseReloj, quedan: Math.max(0, Math.floor((t - (finMazo ?? new Date(reloj.inicio).getTime())) / 1_000)) }
  }
  const finPartida = new Date(reloj.finPartida).getTime()
  const finAdicional = new Date(reloj.finAdicional).getTime()
  const fase: FaseReloj = t < finPartida ? 'partida' : t < finAdicional ? 'adicional' : 'cumplido'
  const quedan = Math.max(0, Math.ceil(((fase === 'partida' ? finPartida : finAdicional) - t) / 1_000))
  return { fase, quedan }
}

/** El tiempo de la ronda; antes de largarlo, con cuánto arranca. */
export function useTiempo({ evento, reloj }: Rondas, corte: boolean) {
  const estado = useReloj(reloj)
  if (estado) return estado
  if (evento.pideLista && evento.verMazo) return { fase: 'mazo' as FaseReloj, quedan: 300 }
  return corte ? { fase: 'libre' as FaseReloj, quedan: 0 } : { fase: 'partida' as FaseReloj, quedan: 2100 }
}

/** 125 → "02:05". */
export function mmss(segundos: number) {
  return `${String(Math.floor(segundos / 60)).padStart(2, '0')}:${String(segundos % 60).padStart(2, '0')}`
}
