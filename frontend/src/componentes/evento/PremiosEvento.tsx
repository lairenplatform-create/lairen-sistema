// Premios de un evento por rango de puestos, de mejor a peor, como los cargó la tienda. Se muestran hasta
// que termina (para que la gente se anote); al terminar, cada uno ve en el standing lo que se llevó.

import type { Premio } from '../../api/tipos'
import { rangoPremio } from '../../torneo/evento'

type Fila = Pick<Premio, 'desde' | 'hasta' | 'descripcion'> & { jugador?: string | null }

export function PremiosEvento({ premios }: { premios: Fila[] }) {
  if (premios.length === 0) return null
  return (
    <section aria-label="Premios" className="flex flex-col gap-3">
      <h2 className="font-headline-sm text-[26px] leading-8 font-semibold text-on-surface">Premios</h2>
      <ListaPremios premios={premios} />
    </section>
  )
}

export function ListaPremios({ premios }: { premios: Fila[] }) {
  return (
      <ol>
        {premios.map((p, i) => (
          <li key={i} className="flex items-baseline gap-3.5 py-3 border-t border-surface-container-highest text-[15px]">
            <span className="flex-none w-24 font-headline-sm text-[22px] leading-none font-semibold text-primary lining-nums">
              {p.desde === null ? 'Sorteo' : rangoPremio({ desde: p.desde, hasta: p.hasta! })}
            </span>
            <span className="min-w-0 text-on-surface">{p.descripcion}{p.jugador && <span className="block text-sm text-primary-fixed">{p.jugador}</span>}</span>
          </li>
        ))}
      </ol>
  )
}
