import type { Liga } from '../api/tipos'

/** Un arco por fecha de la liga: lleno la jugada, encendido la que se juega ahora, vacío la que falta. */
export function Arcos({ liga, grande = false }: { liga: Liga; grande?: boolean }) {
  const faltan = liga.oficial ? Math.max(8 - liga.fechas.length, 0) : 0
  const estados = [...liga.fechas.map((f) => f.estado), ...Array<'PROXIMA'>(faltan).fill('PROXIMA')]
  if (estados.length === 0) return null
  return (
    <span aria-hidden="true" className={`flex flex-wrap ${grande ? 'gap-1' : 'gap-[3px]'}`}>
      {estados.map((e, i) => (
        <span key={i} className={`rounded-t-full border-[1.5px] ${grande ? 'w-8 h-[42px]' : 'w-4 h-[21px]'} ${
          e === 'TERMINADA' ? 'bg-primary border-primary'
            : e === 'EN_CURSO' ? 'bg-secondary-container border-primary shadow-brasa' : 'border-outline-variant'
        }`} />
      ))}
    </span>
  )
}
