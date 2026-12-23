import type { Rol } from '../api/tipos'

/** Primera pantalla de cada modo. */
export const INICIO_PANEL: Record<Rol, string> = {
  ADMIN: '/admin/pendientes',
  TIENDA: '/admin/tienda/resumen',
  JUEZ: '/admin/tienda/eventos',
  JUGADOR: '/cuenta',
}

/** Adónde ir al entrar: en modo jugador, a donde iba (si iba a algún lado); en los otros, a su panel. */
export function destinoAlEntrar(rol: Rol, volverA?: string) {
  return rol === 'JUGADOR' ? volverA ?? INICIO_PANEL.JUGADOR : INICIO_PANEL[rol]
}
