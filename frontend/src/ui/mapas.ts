// Links para llegar a una dirección. En el celular abren la app (Google Maps o Waze) si está instalada.

export const linkGoogleMaps = (direccion: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`

export const linkWaze = (direccion: string) =>
  `https://waze.com/ul?q=${encodeURIComponent(direccion)}&navigate=yes`

/** Google Calendar con el evento cargado. Dura 4 horas: no se sabe cuándo termina. */
export function linkCalendario(nombre: string, inicio: string, lugar: string) {
  const fecha = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '')
  const desde = Date.parse(inicio)
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: 'TEMPLATE', text: nombre, dates: `${fecha(desde)}/${fecha(desde + 4 * 3_600_000)}`, location: lugar })}`
}
