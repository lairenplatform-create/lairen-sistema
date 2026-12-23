import type { Liga } from '../api/tipos'

/** Un arco por lugar del evento: los llenos son los anotados. */
export function ArcosCupo({ anotados, cupo }: { anotados: number; cupo: number }) {
  if (cupo > 64) return null // con más no entran de un vistazo: queda el número
  return (
    <span aria-hidden="true" className="flex flex-wrap gap-[3px]">
      {Array.from({ length: cupo }, (_, i) => (
        <span key={i} className={`w-3.5 h-[18px] rounded-t-full border-[1.5px] ${i < anotados ? 'bg-primary border-primary' : 'border-outline-variant'}`} />
      ))}
    </span>
  )
}

/** Un arco por fecha de la liga: lleno la jugada, encendido la que se juega ahora, vacío la que falta. */
/** `medida`, si no es la chica ni la grande. */
export function Arcos({ liga, grande = false, medida }: { liga: Liga; grande?: boolean; medida?: string }) {
  const faltan = liga.oficial ? Math.max(8 - liga.fechas.length, 0) : 0
  const estados = [...liga.fechas.map((f) => f.estado), ...Array<'PROXIMA'>(faltan).fill('PROXIMA')]
  if (estados.length === 0) return null
  return (
    <span aria-hidden="true" className={`flex flex-wrap ${grande ? 'gap-1' : 'gap-[3px]'}`}>
      {estados.map((e, i) => (
        <span key={i} className={`rounded-t-full border-[1.5px] ${medida ?? (grande ? 'w-6.5 h-[34px] md:w-8 md:h-[42px]' : 'w-3.5 h-[17px] md:w-4 md:h-[21px]')} ${
          e === 'TERMINADA' ? 'bg-primary border-primary'
            : e === 'EN_CURSO' ? 'bg-secondary-container border-primary shadow-brasa' : 'border-outline-variant'
        }`} />
      ))}
    </span>
  )
}
