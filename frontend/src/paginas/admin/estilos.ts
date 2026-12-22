// Clases compartidas del panel admin.

/** Campo de la maqueta: fondo oscuro, borde claro y foco dorado. */
export function claseCampo(extra = '') {
  return `w-full bg-surface-container-lowest border border-outline/60 text-on-surface placeholder:text-outline text-base min-h-12 px-3.5 py-2.5 outline-none focus:border-oro ${extra}`
}

/** Botón chico de las listas del panel (Elegir, Rearmar, Quitar...); el color va aparte. */
export const botonChico = 'px-3 py-1 bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm disabled:opacity-50'
