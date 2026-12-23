// La tarjeta del reloj: el tiempo de la ronda, cuántos resultados van y lo que sigue cuando están todos.

import type { ReactNode } from 'react'
import { useLargarReloj, usePausarReloj } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { mmss, useReloj } from '../../componentes/evento/reloj'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Falla } from './piezas'

const MOMENTOS = {
  mazo: 'Para ver el mazo del rival y sidear',
  partida: 'Tiempo de partida',
  adicional: 'Tiempo adicional: 10 minutos o 6 turnos, 3 por jugador',
  cumplido: 'Se terminó el tiempo adicional',
  libre: 'Sin tiempo de ronda: juegan hasta que uno gane',
}

export function Tiempo({ datos, titulo, van, total, corte = false, children }: {
  datos: Rondas; titulo: string; van: number; total: number; corte?: boolean; children?: ReactNode
}) {
  const { id, pideLista, verMazo } = datos.evento
  const { reloj } = datos
  const largar = useLargarReloj(id)
  const pausar = usePausarReloj(id)
  // antes de largarlo se ve con cuánto arranca
  const estado = useReloj(reloj) ?? (pideLista && verMazo ? { fase: 'mazo' as const, quedan: 300 } : corte ? { fase: 'libre' as const, quedan: 0 } : { fase: 'partida' as const, quedan: 2100 })
  return (
    <section aria-label="Tiempo" className="flex flex-col gap-4 p-4 md:px-7 md:py-6 bg-[linear-gradient(120deg,#3d2e10,#1b1b20_70%)]">
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <span className="block text-sm text-on-surface-variant">{titulo}</span>
          <span role="timer" className="block font-headline-lg text-[52px] md:text-[68px] leading-[1.05] font-semibold lining-nums datos">{mmss(estado.quedan)}</span>
          <span className="block text-sm text-primary-fixed">{MOMENTOS[estado.fase]}</span>
        </div>
        <div className="flex-none text-right">
          <span className="block text-sm text-on-surface-variant">Resultados</span>
          <strong className="font-headline-md text-[28px] leading-[1.2] font-semibold lining-nums">{van} de {total}</strong>
        </div>
      </div>
      {van < total && !reloj && (
        <button type="button" disabled={largar.isPending} onClick={() => largar.mutate(undefined)} className={`${BOTON_PRINCIPAL} md:self-start`}>Largar el tiempo</button>
      )}
      {van < total && reloj && estado.fase !== 'cumplido' && (
        <button type="button" disabled={pausar.isPending} onClick={() => pausar.mutate(!reloj.pausa)} className={`${BOTON_SECUNDARIO} md:self-start`}>{reloj.pausa ? 'Seguir' : 'Pausar'}</button>
      )}
      <Falla error={largar.error ?? pausar.error} />
      {van === total && children && <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-5 pt-4 border-t border-[#5a4620]">{children}</div>}
    </section>
  )
}
