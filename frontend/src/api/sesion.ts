// Sesión: el JWT del login, con el rol (admin, tienda, juez o jugador). Se guarda en localStorage (dura lo
// que el token, 30 días, aunque se cierre el navegador) y en memoria como respaldo si el storage está
// bloqueado. "Salir" la borra y anula el token en el back.
// Las sesiones viejas en sessionStorage se descartan: hay que volver a entrar una vez.

import type { LoginRespuesta, Rol } from './tipos'

const CLAVE = 'torneo.sesion'

export interface Sesion {
  token: string
  expiraEn: string
  rol: Rol
  /** Nombre de usuario (las sesiones de antes de S3 no lo tienen). */
  usuario?: string
  /** Nombre completo (jueces y jugadores). */
  nombre?: string | null
  /** Solo para los usuarios de tienda y los jueces. */
  tienda: { id: number; nombre: string } | null
}

let enMemoria: Sesion | null = null
const oyentes = new Set<() => void>()

function avisar() {
  oyentes.forEach((f) => f())
}

export function leerSesion(): Sesion | null {
  let sesion = enMemoria
  try {
    const guardada = localStorage.getItem(CLAVE)
    if (guardada) sesion = JSON.parse(guardada) as Sesion
  } catch {
    // storage bloqueado o dato corrupto: queda lo de memoria
  }
  if (sesion && Date.parse(sesion.expiraEn) <= Date.now()) {
    cerrarSesion()
    return null
  }
  // las sesiones de antes de los usuarios de tienda eran todas de admin
  return sesion && { ...sesion, rol: sesion.rol ?? 'ADMIN', tienda: sesion.tienda ?? null }
}

export function guardarSesion(login: Pick<LoginRespuesta, 'token' | 'expiraEn'> & Partial<LoginRespuesta>) {
  enMemoria = {
    token: login.token, expiraEn: login.expiraEn, rol: login.rol ?? 'ADMIN',
    usuario: login.usuario, nombre: login.nombre ?? null, tienda: login.tienda ?? null,
  }
  try {
    localStorage.setItem(CLAVE, JSON.stringify(enMemoria))
  } catch {
    // sin storage, alcanza con memoria
  }
  avisar()
}

export function cerrarSesion() {
  const habia = enMemoria !== null || tieneGuardada()
  enMemoria = null
  try {
    localStorage.removeItem(CLAVE)
    sessionStorage.removeItem(CLAVE) // la de antes de S3, por si quedó
  } catch {
    // nada
  }
  if (habia) avisar()
}

function tieneGuardada() {
  try {
    return localStorage.getItem(CLAVE) !== null
  } catch {
    return false
  }
}

/** Para useSyncExternalStore: avisa cuando se inicia o se cierra la sesión. */
export function suscribirSesion(oyente: () => void) {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}
