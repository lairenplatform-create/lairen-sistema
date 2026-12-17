// B16: las ligas de la tienda, en su página pública. Sin ligas no muestra nada.

import { Link } from 'react-router'
import { useLigasDeTienda } from '../api/consultas'

export function LigasDeTienda({ tiendaId }: { tiendaId: number }) {
  const ligas = useLigasDeTienda(tiendaId).data
  if (!ligas?.length) return null
  return (
    <nav aria-label="Ligas" className="flex flex-col gap-space-xs">
      <h2 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Ligas</h2>
      <ul className="flex flex-wrap gap-space-sm">
        {ligas.map((l) => (
          <li key={l.id}>
            <Link to={`/ligas/${l.id}`} className="h-9 px-3 flex items-center bg-surface-container hover:bg-surface-container-high text-secondary font-label-sm text-label-sm uppercase tracking-wider">
              {l.nombre}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
