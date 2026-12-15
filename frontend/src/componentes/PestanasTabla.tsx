// Pestañas General / tiendas.
// Siempre en una sola línea, sin desplazamiento: en mobile van en 4 columnas iguales y las tiendas
// usan su nombre corto (Dealers, Citadel).

import type { Tienda } from '../api/tipos'
import { Icono } from '../ui/Icono'
import { heraldica } from '../ui/tiendas'

/** "Magic Dealers" → "Dealers", "Card Citadel" → "Citadel": la última palabra. */
function nombreCortoTienda(nombre: string) {
  return nombre.trim().split(/\s+/).at(-1) ?? nombre
}

/** @param activa id de la tienda elegida, o null para la general. */
export function PestanasTabla({ tiendas, activa, elegir }: {
  tiendas: Tienda[]
  activa: number | null
  elegir: (tiendaId: number | null) => void
}) {
  // La pestaña elegida toma el color de su tienda (General: fuego)
  const clase = (seleccionada: boolean, regla?: Tienda['regla']) =>
    `min-w-0 px-1 sm:px-4 py-2 font-label-sm text-label-sm sm:font-label-md sm:text-label-md uppercase tracking-wider flex items-center justify-center gap-1 sm:gap-2 whitespace-nowrap transition-colors ${
      seleccionada
        ? heraldica(regla).pestanaActiva
        : 'bg-surface-container-low hover:bg-surface-container text-on-surface-variant hover:text-on-surface'
    }`

  return (
    <div role="tablist" aria-label="Tabla"
      className="grid gap-1 sm:flex sm:items-center bg-surface-container-lowest p-1"
      style={{ gridTemplateColumns: `repeat(${tiendas.length + 1}, minmax(0, 1fr))` }}>
      <button type="button" role="tab" aria-selected={activa === null} onClick={() => elegir(null)} className={clase(activa === null)}>
        <Icono nombre="military_tech" className="text-[14px] sm:text-[16px]" />
        General
      </button>
      {tiendas.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={activa === t.id} onClick={() => elegir(t.id)}
          aria-label={t.nombre} className={clase(activa === t.id, t.regla)}>
          <span className={`w-1.5 h-1.5 sm:w-2 sm:h-2 shrink-0 rounded-full ${activa === t.id ? 'bg-white' : heraldica(t.regla).punto}`} />
          <span className="sm:hidden truncate">{nombreCortoTienda(t.nombre)}</span>
          <span className="hidden sm:inline">{t.nombre}</span>
        </button>
      ))}
    </div>
  )
}
