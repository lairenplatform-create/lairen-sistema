import { useMemo, useSyncExternalStore } from 'react'
import { leerSesion, suscribirSesion, type Sesion } from './sesion'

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
