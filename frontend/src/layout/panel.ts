import type { Rol } from '../api/tipos'

/** Primera pantalla del panel de cada rol. */
export const INICIO_PANEL: Record<Rol, string> = {
  ADMIN: '/admin/fechas',
  TIENDA: '/admin/tienda/fechas',
  JUEZ: '/admin/tienda/fechas',
  JUGADOR: '/cuenta',
}
