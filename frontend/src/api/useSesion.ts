import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from './endpoints'
import { puede, type Tarea } from './permisos'
import { actualizarModos, cerrarSesion, elegirModo, leerSesion, modosDe, suscribirSesion, type Modo, type Sesion } from './sesion'
import type { RolTienda } from './tipos'

/** true si hay alguien logueado con el token vigente. Se actualiza solo al entrar o salir. */
export function useHaySesion() {
  return useSyncExternalStore(suscribirSesion, () => leerSesion() !== null)
}

type DatosSesion = Pick<Sesion, 'rol' | 'tienda' | 'usuario' | 'nombre' | 'modos'>

/** Modo (rol y tienda), nombre y modos del que está logueado, o null. */
export function useSesion(): DatosSesion | null {
  // el snapshot es un texto para que no cambie de identidad en cada lectura
  const clave = useSyncExternalStore(suscribirSesion, () => {
    const s = leerSesion()
    return s ? JSON.stringify({ rol: s.rol, tienda: s.tienda, usuario: s.usuario, nombre: s.nombre, modos: s.modos }) : ''
  })
  return useMemo(() => (clave ? (JSON.parse(clave) as DatosSesion) : null), [clave])
}

/** Su rol en la tienda en la que trabaja ahora (modo tienda o juez), o null. */
export function useRolEnTienda(): RolTienda | null {
  const sesion = useSesion()
  return sesion?.tienda ? sesion.modos.tiendas.find((e) => e.tiendaId === sesion.tienda!.id)?.rol ?? null : null
}

/**
 * Si la tienda en la que trabaja juega el torneo Entretienda (true si no está en una tienda). Las que se
 * registraron solas no tienen eventos ni semanas del torneo (B3). Una sesión guardada de antes no trae el dato:
 * cuenta como del torneo hasta que se refresquen los modos.
 */
export function useTiendaEnTorneo() {
  const sesion = useSesion()
  return !sesion?.tienda || sesion.modos.tiendas.find((e) => e.tiendaId === sesion.tienda!.id)?.enTorneo !== false
}

/** Si puede hacer esa tarea en el panel en el que está: el admin, todo; en una tienda, según su rol. */
export function usePuede(tarea: Tarea) {
  const sesion = useSesion()
  const rol = useRolEnTienda()
  return sesion?.rol === 'ADMIN' || puede(rol, tarea)
}

/** Los modos de la cuenta logueada, en el orden en que se muestran. */
export function useModos(): Modo[] {
  const sesion = useSesion()
  return useMemo(() => (sesion ? modosDe(sesion.modos) : []), [sesion])
}

/**
 * Cambia de modo. Borra lo que había en caché: los datos de una tienda no tienen que verse en otra.
 * @returns la función para elegir un modo
 */
export function useCambiarModo() {
  const qc = useQueryClient()
  return useCallback((modo: Modo) => {
    elegirModo(modo)
    qc.clear()
  }, [qc])
}

/**
 * Trae los modos de ahora al abrir la app (alguien lo pudo sumar a un equipo o sacar). Se usa una vez,
 * en el marco de la app.
 */
export function useModosAlDia() {
  const haySesion = useHaySesion()
  const { data } = useQuery({
    queryKey: ['sesion'],
    queryFn: ({ signal }) => api.sesion({ signal }),
    enabled: haySesion,
    staleTime: 60_000,
  })
  useEffect(() => {
    if (data) actualizarModos(data)
  }, [data])
}

/** Cerrar la sesión: avisa al back sin esperarlo y la cierra acá, aunque el back no conteste. */
export function useSalir() {
  const qc = useQueryClient()
  return useCallback(() => {
    // primero se avisa al back (con el token todavía guardado); si no contesta (dormido, sin conexión),
    // la sesión se cierra igual en el navegador
    api.logout().catch(() => {})
    cerrarSesion()
    qc.clear()
  }, [qc])
}
