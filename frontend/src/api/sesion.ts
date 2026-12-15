// Sesión: el JWT del login y los modos de la cuenta (jugador, tienda, juez, admin), con el modo en el que
// está ahora. Se guarda en localStorage (dura lo que el token, 30 días, aunque se cierre el navegador) y en
// memoria como respaldo si el storage está bloqueado. "Salir" la borra y anula el token en el back.
// Las sesiones de antes de los modos (sin "modos") se descartan: hay que volver a entrar una vez.

import type { LoginRespuesta, Modos, Rol, SesionRespuesta } from './tipos'

const CLAVE = 'torneo.sesion'
/** El último modo elegido, para volver a él al entrar otra vez (no es secreto: sobrevive a "Salir"). */
const CLAVE_MODO = 'torneo.modo'

/** Un modo en el que se puede estar: el rol y, en modo tienda o juez, de qué tienda. */
export interface Modo {
  rol: Rol
  tienda: { id: number; nombre: string } | null
}

export interface Sesion extends Modo {
  token: string
  expiraEn: string
  /** Nombre de usuario. */
  usuario: string
  /** Nombre completo, o null. */
  nombre: string | null
  modos: Modos
}

let enMemoria: Sesion | null = null
const oyentes = new Set<() => void>()

function avisar() {
  oyentes.forEach((f) => f())
}

/** Todos los modos de la cuenta, en el orden en que se muestran: jugador, cada tienda y admin. */
export function modosDe(modos: Modos): Modo[] {
  const lista: Modo[] = []
  if (modos.jugador) lista.push({ rol: 'JUGADOR', tienda: null })
  for (const e of modos.tiendas) {
    lista.push({ rol: e.rol === 'JUEZ' ? 'JUEZ' : 'TIENDA', tienda: { id: e.tiendaId, nombre: e.tienda } })
  }
  if (modos.admin) lista.push({ rol: 'ADMIN', tienda: null })
  return lista
}

export function mismoModo(a: Modo, b: Modo) {
  return a.rol === b.rol && (a.tienda?.id ?? null) === (b.tienda?.id ?? null)
}

/** El modo con el que se entra: el último elegido si todavía lo tiene; si no, el primero (jugador, si tiene). */
function modoInicial(modos: Modos, actual?: Modo): Modo {
  const lista = modosDe(modos)
  const preferido = actual ?? leerModoElegido()
  return (preferido && lista.find((m) => mismoModo(m, preferido))) ?? lista[0] ?? { rol: 'JUGADOR', tienda: null }
}

export function leerSesion(): Sesion | null {
  let sesion = enMemoria
  try {
    const guardada = localStorage.getItem(CLAVE)
    if (guardada) sesion = JSON.parse(guardada) as Sesion
  } catch {
    // storage bloqueado o dato corrupto: queda lo de memoria
  }
  if (sesion && (Date.parse(sesion.expiraEn) <= Date.now() || !sesion.modos)) {
    cerrarSesion()
    return null
  }
  return sesion
}

function escribir(sesion: Sesion) {
  enMemoria = sesion
  try {
    localStorage.setItem(CLAVE, JSON.stringify(sesion))
  } catch {
    // sin storage, alcanza con memoria
  }
  avisar()
}

export function guardarSesion(login: Pick<LoginRespuesta, 'token' | 'expiraEn' | 'usuario' | 'nombre' | 'modos'>) {
  escribir({
    token: login.token, expiraEn: login.expiraEn, usuario: login.usuario, nombre: login.nombre ?? null,
    modos: login.modos, ...modoInicial(login.modos),
  })
}

/** Cambia de modo (por ejemplo, de jugador a la tienda) sin volver a entrar. */
export function elegirModo(modo: Modo) {
  const sesion = leerSesion()
  if (!sesion || !modosDe(sesion.modos).some((m) => mismoModo(m, modo))) return
  try {
    localStorage.setItem(CLAVE_MODO, JSON.stringify({ rol: modo.rol, tienda: modo.tienda }))
  } catch {
    // sin storage, se elige de nuevo la próxima vez
  }
  escribir({ ...sesion, rol: modo.rol, tienda: modo.tienda })
}

/** Los modos de ahora (GET /api/auth/sesion): si perdió el modo en el que estaba, pasa a otro. */
export function actualizarModos(datos: SesionRespuesta) {
  const sesion = leerSesion()
  if (!sesion) return
  const siguiente: Sesion = { ...sesion, usuario: datos.usuario, nombre: datos.nombre, modos: datos.modos,
    ...modoInicial(datos.modos, sesion) }
  if (JSON.stringify(siguiente) !== JSON.stringify(sesion)) escribir(siguiente)
}

function leerModoElegido(): Modo | null {
  try {
    const guardado = localStorage.getItem(CLAVE_MODO)
    return guardado ? (JSON.parse(guardado) as Modo) : null
  } catch {
    return null
  }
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

/** Para useSyncExternalStore: avisa cuando se inicia o se cierra la sesión, o cambia el modo. */
export function suscribirSesion(oyente: () => void) {
  oyentes.add(oyente)
  return () => {
    oyentes.delete(oyente)
  }
}
