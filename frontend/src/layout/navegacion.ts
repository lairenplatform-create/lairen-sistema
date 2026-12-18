// Secciones de la navegación pública (header en desktop, barra inferior en mobile).

export const TEMPORADA = 'Temporada I'

interface Seccion {
  ruta: string
  etiqueta: string
  /** Ícono de la barra inferior mobile. */
  icono: string
  enVivo?: boolean
  /** Solo en la barra inferior: en desktop el header ya tiene el campo "Buscar jugador". */
  soloMobile?: boolean
  /** Solo en el header: en la barra inferior no entra (B22). */
  soloDesktop?: boolean
}

export const SECCIONES: Seccion[] = [
  { ruta: '/', etiqueta: 'Inicio', icono: 'fort' },
  { ruta: '/en-vivo', etiqueta: 'En vivo', icono: 'local_fire_department', enVivo: true },
  { ruta: '/eventos', etiqueta: 'Eventos', icono: 'event_available' },
  { ruta: '/clasificados', etiqueta: 'Clasificados', icono: 'verified', soloDesktop: true },
  { ruta: '/buscar', etiqueta: 'Buscar', icono: 'search', soloMobile: true },
]
