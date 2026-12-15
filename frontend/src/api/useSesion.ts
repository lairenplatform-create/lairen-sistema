import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api } from './endpoints'
import { cerrarSesion, leerSesion, suscribirSesion, type Sesion } from './sesion'

/** true si hay alguien logueado con el token vigente. Se actualiza solo al entrar o salir. */
export function useHaySesion() {
  return useSyncExternalStore(suscribirSesion, () => leerSesion() !== null)
}

type DatosSesion = Pick<Sesion, 'rol' | 'tienda' | 'usuario' | 'nombre'>

/** Rol, tienda y nombre del que está logueado, o null. */
export function useSesion(): DatosSesion | null {
  // el snapshot es un texto para que no cambie de identidad en cada lectura
  const clave = useSyncExternalStore(suscribirSesion, () => {
    const s = leerSesion()
    return s ? JSON.stringify({ rol: s.rol, tienda: s.tienda, usuario: s.usuario, nombre: s.nombre }) : ''
  })
  return useMemo(() => (clave ? (JSON.parse(clave) as DatosSesion) : null), [clave])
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
