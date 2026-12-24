// Cuántas rondas suizas se juegan: se cambian de a una hasta que se arma el top.

import { useCantidadRondas } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { BOTON_CHICO } from '../../ui/clases'
import { Falla } from './piezas'

const MAXIMO = 15

export function CuantasRondas({ datos: { evento, rondas, borrador } }: { datos: Rondas }) {
  const cambiar = useCantidadRondas(evento.id)
  const cuantas = evento.rondasSuizas
  if (cuantas === null || evento.corte !== null || evento.tipo === 'REPECHAJE') return null
  const boton = (texto: string, signo: string, nueva: number, tope: boolean) => (
    <button type="button" aria-label={texto} disabled={tope || cambiar.isPending} onClick={() => cambiar.mutate(nueva)} className={`${BOTON_CHICO} text-xl disabled:opacity-40`}>{signo}</button>
  )
  return (
    <div role="group" aria-label="Rondas suizas" className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <span className="text-[15px] text-on-surface-variant">Rondas suizas</span>
      {boton('Una ronda menos', '−', cuantas - 1, cuantas <= Math.max(1, rondas.length + (borrador ? 1 : 0)))}
      <strong role="status" aria-label="Cuántas rondas" className="min-w-6 text-center text-xl lining-nums">{cuantas}</strong>
      {boton('Una ronda más', '+', cuantas + 1, cuantas >= MAXIMO)}
      <Falla error={cambiar.error} />
    </div>
  )
}
