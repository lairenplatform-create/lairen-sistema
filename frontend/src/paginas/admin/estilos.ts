// Clases compartidas del panel admin.

/** Input/select de DESIGN.md: fondo #0a0a0c, borde #27272a y foco dorado. */
export function claseCampo(extra = '') {
  return `w-full bg-[#0a0a0c] border border-[#27272a] text-on-surface placeholder:text-outline font-body-md text-body-md px-3 py-2.5 outline-none focus:border-oro ${extra}`
}

/** Botón chico de las listas del panel (Elegir, Rearmar, Quitar...); el color va aparte. */
export const botonChico = 'px-3 py-1 bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm uppercase tracking-wider disabled:opacity-50'
