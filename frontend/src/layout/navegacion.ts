// Secciones de la navegación pública: las mismas en el header (compu) y en la barra de abajo (celular).

/** Los clasificados y el Entretienda se abren desde Ligas. */
export const esDeLigas = (ruta: string) => /^\/(clasificados|entretienda)/.test(ruta)

export const SECCIONES = [
  { ruta: '/', etiqueta: 'Inicio', icono: 'home' },
  { ruta: '/eventos', etiqueta: 'Eventos', icono: 'calendar_today' },
  { ruta: '/ligas', etiqueta: 'Ligas', icono: 'emoji_events' },
  { ruta: '/tiendas', etiqueta: 'Tiendas', icono: 'storefront' },
]
