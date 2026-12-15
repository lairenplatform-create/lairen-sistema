// Sesiones para los tests: arman el login como lo devuelve el back, con los modos del rol pedido.

import { guardarSesion } from '../api/sesion'
import type { Modos, Rol } from '../api/tipos'
import { TIENDA_DEL_MOCK } from '../mocks/handlers'

const enUnaHora = () => new Date(Date.now() + 3_600_000).toISOString()

/** Los modos de una cuenta que solo tiene ese rol (tienda y juez, en la tienda del mock). */
export function modosDe(rol: Rol): Modos {
  const tienda = (r: 'DUENO' | 'JUEZ') => [{ tiendaId: TIENDA_DEL_MOCK.id, tienda: TIENDA_DEL_MOCK.nombre, rol: r }]
  return {
    jugador: rol === 'JUGADOR',
    admin: rol === 'ADMIN',
    tiendas: rol === 'TIENDA' ? tienda('DUENO') : rol === 'JUEZ' ? tienda('JUEZ') : [],
  }
}

/** Deja la sesión iniciada con ese rol. */
export function entrarComo(rol: Rol, { token = 't', usuario = 'usuario', nombre = null as string | null, expiraEn = enUnaHora() } = {}) {
  guardarSesion({ token, expiraEn, usuario, nombre, modos: modosDe(rol) })
}
