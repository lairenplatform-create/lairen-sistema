import { useState, type ReactNode } from 'react'
import { Icono } from '../ui/Icono'

/** Algo que ya se jugó (una fecha, un torneo, una liga): quién ganó y, al tocarlo, los primeros puestos. */
export function FilaPlegable({ titulo, detalle, gano, primeros, children }: {
  titulo: string
  detalle: string
  gano: string | undefined
  primeros: { posicion: number; nombre: string; dato?: ReactNode }[]
  children?: ReactNode
}) {
  const [abierta, setAbierta] = useState(false)
  return (
    <>
      <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)}
        className={`w-full flex items-center justify-between gap-3.5 min-h-17 px-3.5 md:px-5 py-2.5 text-left ${abierta ? 'bg-dorado-oscuro' : 'bg-surface-container-low hover:bg-surface-container-high'}`}>
        <span className="min-w-0">
          <span className="block font-headline-sm text-xl">{titulo}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{detalle}</span>
        </span>
        {gano && <span className="flex-none max-w-[45%] flex items-center gap-2 text-[15px] font-bold text-primary"><Icono nombre="crown" relleno className="text-[18px]" />{gano}</span>}
      </button>
      {abierta && (
        <div className="px-3.5 md:px-5 pb-2 bg-surface-container-low text-[15px]">
          <ol aria-label={`Primeros de ${titulo}`} className="datos">
            {primeros.map((p, i) => (
              <li key={i} className="grid grid-cols-[34px_1fr_auto] items-center gap-2 min-h-11 border-t border-surface-container-highest">
                <span className="text-outline">{p.posicion}</span>
                <span className={`font-semibold ${i ? '' : 'text-primary'}`}>{p.nombre}</span><strong>{p.dato}</strong>
              </li>
            ))}
          </ol>
          {children}
        </div>
      )}
    </>
  )
}
