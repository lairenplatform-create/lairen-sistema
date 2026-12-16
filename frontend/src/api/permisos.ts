// Qué puede hacer cada rol del equipo de una tienda (B2). Es lo mismo que controla el back
// (RolTienda.java): acá solo sirve para no mostrar lo que el back va a rechazar.

import type { RolTienda } from './tipos'

/** El día del evento (anotar, presentes, rondas), manejar los eventos, o armar el equipo. */
export type Tarea = 'EL_DIA' | 'EVENTOS' | 'EQUIPO' | 'PAGINA'

const TAREAS: Record<RolTienda, Tarea[]> = {
  DUENO: ['EL_DIA', 'EVENTOS', 'EQUIPO', 'PAGINA'],
  ORGANIZADOR: ['EL_DIA', 'EVENTOS'],
  JUEZ: ['EL_DIA'],
}

export function puede(rol: RolTienda | null | undefined, tarea: Tarea) {
  return rol ? TAREAS[rol].includes(tarea) : false
}

/** Cómo se llama cada rol, con qué ícono se muestra y qué hace. */
export const ROLES: Record<RolTienda, { nombre: string; icono: string; ayuda: string }> = {
  DUENO: { nombre: 'Dueño', icono: 'storefront', ayuda: 'Hace todo y es el único que arma el equipo.' },
  ORGANIZADOR: { nombre: 'Organizador', icono: 'event_note', ayuda: 'Crea y borra eventos, carga premios y lleva el día.' },
  JUEZ: { nombre: 'Juez', icono: 'gavel', ayuda: 'Lleva el evento el día que se juega: lista, presentes, mesas y resultados.' },
}

/** En el orden en que se muestran. */
export const LISTA_ROLES: RolTienda[] = ['DUENO', 'ORGANIZADOR', 'JUEZ']
