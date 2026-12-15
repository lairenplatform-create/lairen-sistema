// Sesiones para los tests: arman el login como lo devuelve el back, con los modos del rol pedido.

import { guardarSesion } from '../api/sesion'
import type { Modos, Rol, RolTienda } from '../api/tipos'
import { TIENDA_DEL_MOCK } from '../mocks/handlers'

const enUnaHora = () => new Date(Date.now() + 3_600_000).toISOString()

/**
 * Los modos de una cuenta que solo tiene ese rol (tienda y juez, en la tienda del mock).
 * @param enTienda su rol en el equipo; por defecto, dueño en modo tienda y juez en modo juez
 */
export function modosDe(rol: Rol, enTienda?: RolTienda): Modos {
  const equipo = (r: RolTienda) => [{ tiendaId: TIENDA_DEL_MOCK.id, tienda: TIENDA_DEL_MOCK.nombre, rol: r, enTorneo: true }]
  return {
    jugador: rol === 'JUGADOR',
    admin: rol === 'ADMIN',
    tiendas: rol === 'TIENDA' ? equipo(enTienda ?? 'DUENO') : rol === 'JUEZ' ? equipo('JUEZ') : [],
  }
}

/** Deja la sesión iniciada con ese rol. */
export function entrarComo(rol: Rol, { token = 't', usuario = 'usuario', nombre = null as string | null, expiraEn = enUnaHora(),
  enTienda = undefined as RolTienda | undefined } = {}) {
  guardarSesion({ token, expiraEn, usuario, nombre, modos: modosDe(rol, enTienda) })
}
