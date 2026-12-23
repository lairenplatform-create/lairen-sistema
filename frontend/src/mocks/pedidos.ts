// Back simulado de las tiendas que se registran solas (B3): el pedido de la cuenta de ejemplo (juanp), los que
// revisa el admin, la lista de todas las tiendas y sus páginas (B4). Guarda estado; los tests lo vuelven a cero con reiniciarPedidos().

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type { DatosPagina, DatosTiendaNueva, PedidoTienda, TiendaDetalle } from '../api/tipos'
import { TIENDAS } from './datos'

const url = (ruta: string) => API_URL + ruta
const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

interface Estado { mio: PedidoTienda | null; otros: PedidoTienda[]; torneo: TiendaDetalle[]; nuevas: TiendaDetalle[]; siguiente: number }
let estado: Estado

/** Una tienda sin nada cargado en su página. */
const sinPagina = { presentacion: null, horarios: [], whatsapp: null, web: null, logo: null, convencion: false }

const base = { ciudad: null, instagram: null, tiendaId: null, motivo: null, creadoEn: '2026-12-12T10:00:00Z', cambiadoEn: '2026-12-12T10:00:00Z', logo: null }

export function reiniciarPedidos() {
  estado = {
    mio: null,
    siguiente: 50,
    otros: [
      { ...base, id: 20, nombre: 'Taberna del Mago', diasJuego: ['Miércoles', 'Sábado'], direccion: 'Av. Santa Fe 3200',
        provincia: 'CABA', ciudad: 'Palermo', whatsapp: '+54 9 11 4444-1111', instagram: 'tabernadelmago', estado: 'PENDIENTE',
        usuario: 'lucia', quien: 'Lucía Díaz', email: 'lucia@mail.com' },
      { ...base, id: 21, nombre: 'Cartas del Sur', diasJuego: ['Jueves'], direccion: 'San Martín 100', provincia: 'Córdoba',
        whatsapp: '351 555 0000', estado: 'RECHAZADO', motivo: 'No encontramos el local en esa dirección',
        usuario: 'tomas', quien: 'Tomás Ruiz', email: 'tomas@mail.com' },
    ],
    torneo: TIENDAS.map((t) => ({ ...t, ...sinPagina, provincia: 'CABA', ciudad: null, instagram: null, pausada: false })),
    nuevas: [{ id: 4, nombre: 'Dragon Shop', regla: null, diaJuego: 'Martes, Viernes', direccion: 'Av. Corrientes 1234',
      provincia: 'CABA', ciudad: 'Almagro', instagram: 'dragonshop', pausada: false, ...sinPagina,
      presentacion: 'Commander los martes y torneos los viernes.', whatsapp: '+54 9 11 5555-1234',
      horarios: [{ dia: 'Martes', desde: '19:00:00', hasta: '23:00:00' }, { dia: 'Viernes', desde: '18:30:00', hasta: null }] }],
  }
}
reiniciarPedidos()

const invalido = (detail: string) => HttpResponse.json({ title: 'Dato inválido', status: 400, detail }, { status: 400 })
const noEncontrado = (detail: string) => HttpResponse.json({ title: 'No encontrado', status: 404, detail }, { status: 404 })
const todas = (): TiendaDetalle[] => [...estado.torneo, ...estado.nuevas].sort((a, b) => a.nombre.localeCompare(b.nombre))
const unaTienda = (id: number) => todas().find((t) => t.id === id)
const vacioANull = (s: string) => s.trim() || null

/** Como el back: días en orden, sin espacios de más, Instagram sin la arroba, y el nombre libre. */
function limpiar(d: DatosTiendaNueva) {
  const nombre = d.nombre.trim()
  if (todas().some((t) => t.nombre.toLowerCase() === nombre.toLowerCase())) {
    return invalido(`Ya hay una tienda que se llama ${nombre}. Si es la tuya, pedile a su dueño que te invite al equipo; si no, usá otro nombre.`)
  }
  return {
    nombre, diasJuego: DIAS.filter((x) => d.diasJuego.includes(x)), direccion: d.direccion.trim(), provincia: d.provincia,
    ciudad: d.ciudad.trim() || null, whatsapp: d.whatsapp.trim(), instagram: d.instagram.trim().replace(/^@/, '') || null,
  }
}

/** Para los tests: el admin rechaza el pedido de la cuenta de ejemplo. */
export function rechazarMiPedido(motivo: string) {
  if (estado.mio) estado.mio = { ...estado.mio, estado: 'RECHAZADO', motivo }
}

export function handlersPedidos(espera: number) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  return [
    http.get(url('/api/cuenta/tienda'), async () => {
      await esperar()
      return estado.mio ? HttpResponse.json(estado.mio) : new HttpResponse(null, { status: 204 })
    }),
    http.post(url('/api/cuenta/tienda'), async ({ request }) => {
      await esperar()
      if (estado.mio && estado.mio.estado !== 'APROBADO') {
        return invalido('Ya pediste una tienda: corregí ese pedido o cancelalo antes de pedir otra.')
      }
      const datos = limpiar((await request.json()) as DatosTiendaNueva)
      if (datos instanceof Response) return datos
      const ahora = new Date().toISOString()
      estado.mio = { ...datos, id: estado.siguiente++, estado: 'PENDIENTE', motivo: null, tiendaId: null,
        usuario: 'juanp', quien: 'Juan Pérez', email: 'juan@mail.com', creadoEn: ahora, cambiadoEn: ahora, logo: null }
      return HttpResponse.json(estado.mio, { status: 201 })
    }),
    http.put(url('/api/cuenta/tienda'), async ({ request }) => {
      await esperar()
      if (!estado.mio || estado.mio.estado === 'APROBADO') return noEncontrado('No tenés ningún pedido de tienda sin aprobar.')
      const datos = limpiar((await request.json()) as DatosTiendaNueva)
      if (datos instanceof Response) return datos
      estado.mio = { ...estado.mio, ...datos, estado: 'PENDIENTE', motivo: null, cambiadoEn: new Date().toISOString() }
      return HttpResponse.json(estado.mio)
    }),
    http.delete(url('/api/cuenta/tienda'), async () => {
      await esperar()
      if (!estado.mio || estado.mio.estado === 'APROBADO') return noEncontrado('No tenés ningún pedido de tienda sin aprobar.')
      estado.mio = null
      return new HttpResponse(null, { status: 204 })
    }),

    http.get(url('/api/admin/pedidos-tienda'), async () => {
      await esperar()
      const abiertos = [...(estado.mio ? [estado.mio] : []), ...estado.otros].filter((p) => p.estado !== 'APROBADO')
      return HttpResponse.json(abiertos.sort((a, b) => Number(a.estado !== 'PENDIENTE') - Number(b.estado !== 'PENDIENTE')))
    }),
    http.post(url('/api/admin/pedidos-tienda/:id/:accion'), async ({ params, request }) => {
      await esperar()
      const pedido = [estado.mio, ...estado.otros].find((p) => p?.id === Number(params.id))
      if (!pedido) return noEncontrado(`No existe el pedido ${String(params.id)}`)
      if (pedido.estado !== 'PENDIENTE') return invalido(`El pedido de ${pedido.nombre} ya no está esperando.`)
      if (params.accion === 'rechazar') {
        const { motivo } = (await request.json()) as { motivo: string }
        if (!motivo.trim()) return HttpResponse.json({ title: 'Dato inválido', status: 400, detail: 'Revisá los datos', errores: { motivo: 'no puede estar vacío' } }, { status: 400 })
        Object.assign(pedido, { estado: 'RECHAZADO', motivo: motivo.trim() })
      } else {
        const id = 100 + estado.nuevas.length
        estado.nuevas.push({ id, nombre: pedido.nombre, regla: null, diaJuego: pedido.diasJuego.join(', '),
          direccion: pedido.direccion, provincia: pedido.provincia, ciudad: pedido.ciudad, instagram: pedido.instagram, pausada: false, ...sinPagina })
        Object.assign(pedido, { estado: 'APROBADO', tiendaId: id })
      }
      return HttpResponse.json(pedido)
    }),
    http.get(url('/api/admin/tiendas'), async () => {
      await esperar()
      return HttpResponse.json(todas())
    }),
    http.post(url('/api/tienda/pagina/logo'), async ({ request }) => {
      await esperar()
      const tienda = unaTienda(Number(request.headers.get('X-Tienda') ?? 1))!
      tienda.logo = (tienda.logo ?? 0) + 1
      return HttpResponse.json(tienda)
    }),
    http.post(url('/api/admin/tiendas/:id/logo'), async ({ params }) => {
      await esperar()
      const tienda = unaTienda(Number(params.id))!
      tienda.logo = (tienda.logo ?? 0) + 1
      return HttpResponse.json(tienda)
    }),
    http.get(url('/api/tiendas/todas'), async () => {
      await esperar()
      return HttpResponse.json(todas().filter((t) => !t.pausada))
    }),
    http.get(url('/api/tiendas/:id'), async ({ params }) => {
      await esperar()
      const tienda = unaTienda(Number(params.id))
      return tienda && !tienda.pausada ? HttpResponse.json(tienda) : noEncontrado(`No existe la tienda ${String(params.id)}`)
    }),
    http.get(url('/api/tienda/pagina'), async ({ request }) => {
      await esperar()
      return HttpResponse.json(unaTienda(Number(request.headers.get('X-Tienda') ?? 1)))
    }),
    http.put(url('/api/tienda/pagina'), async ({ request }) => {
      await esperar()
      const tienda = unaTienda(Number(request.headers.get('X-Tienda') ?? 1))!
      const d = (await request.json()) as DatosPagina
      const horarios = DIAS.flatMap((dia) => d.horarios.filter((h) => h.dia === dia))
        .map((h) => ({ dia: h.dia, desde: `${h.desde}:00`, hasta: h.hasta ? `${h.hasta}:00` : null }))
      Object.assign(tienda, {
        nombre: d.nombre.trim(), presentacion: vacioANull(d.presentacion), horarios, diaJuego: horarios.map((h) => h.dia).join(', '),
        direccion: d.direccion.trim(), provincia: d.provincia, ciudad: vacioANull(d.ciudad),
        instagram: vacioANull(d.instagram.replace(/^@/, '')), whatsapp: vacioANull(d.whatsapp), web: vacioANull(d.web),
      })
      return HttpResponse.json(tienda)
    }),
    http.post(url('/api/admin/tiendas/:id/:accion'), async ({ params }) => {
      await esperar()
      const tienda = estado.nuevas.find((t) => t.id === Number(params.id))
      if (!tienda) return invalido('Esa tienda juega el torneo Entretienda: no se puede pausar.')
      tienda.pausada = params.accion === 'pausar'
      return HttpResponse.json(tienda)
    }),
  ]
}
