// Premios de un evento por rango de puestos, de mejor a peor, como los cargó la tienda. Se muestran antes
// de que se juegue (para que la gente se anote); al terminar, cada uno ve en el standing lo que se llevó.

import type { Premio } from '../../api/tipos'
import { rangoPremio } from '../../torneo/evento'
import { Icono } from '../../ui/Icono'

const METAL: Record<number, string> = { 1: 'text-secondary', 2: 'text-[#c0c0c8]', 3: 'text-[#cd8a54]' }

export function PremiosEvento({ premios }: { premios: Premio[] }) {
  if (premios.length === 0) return null
  return (
    <section aria-label="Premios" className="bg-surface-container-low p-space-md flex flex-col gap-space-sm">
      <h2 className="flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface">
        <Icono nombre="redeem" className="text-secondary" /> Premios
      </h2>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {premios.map((p) => (
          <li key={p.id} className="flex items-center gap-3 bg-surface-container-lowest px-3 py-2">
            <span className={`shrink-0 font-headline-sm text-headline-sm ${p.desde !== null && p.desde === p.hasta ? METAL[p.desde] ?? 'text-on-surface-variant' : 'text-on-surface-variant'}`}>
              {p.desde === null ? 'Sorteo' : rangoPremio({ desde: p.desde, hasta: p.hasta! })}
            </span>
            <span className="font-body-md text-body-md text-on-surface">{p.descripcion}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
