// Clases compartidas del panel admin.

/** Campo de la maqueta: fondo oscuro, borde claro y foco dorado. */
export function claseCampo(extra = '') {
  return `w-full bg-surface-container-lowest border border-outline/60 text-on-surface placeholder:text-outline text-base min-h-12 px-3.5 py-2.5 outline-none focus:border-oro ${extra}`
}

/** Botón chico de las listas del panel (Elegir, Rearmar, Quitar...); el color va aparte. */
export const botonChico = 'inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 bg-surface-container-high hover:bg-surface-container-highest font-body-sm text-body-sm font-semibold whitespace-nowrap transition-colors disabled:opacity-50'
