// B16: las ligas de Antigua (la tienda del mock). Guarda estado entre pedidos; los tests lo vuelven a cero con
// reiniciarLigas(). La tabla no se calcula: los totales de ejemplo más los ajustes.

import { delay, http, HttpResponse } from 'msw'
import { API_URL } from '../api/cliente'
import type { AjusteLiga, Clasificado, DatosLiga, FilaLiga, Liga, PasesEvento, PasesExtra, TablaLiga, Temporada } from '../api/tipos'
import { EVENTOS } from './datos'

const url = (ruta: string) => API_URL + ruta
const invalido = (detail: string) => HttpResponse.json({ title: 'Dato inválido', status: 400, detail }, { status: 400 })
const noEncontrado = (detail: string) => HttpResponse.json({ title: 'No encontrado', status: 404, detail }, { status: 404 })

const COMUN = { repechajeId: null, repechajeInicio: null, repechajePendiente: false, descripcion: null, formato: 'Construido', cada: 'SEMANA', cupo: 16,
  mejorDe: 1, pideLista: false, propias: [], premios: [] } satisfies Partial<Liga>

const FILAS: FilaLiga[] = [
  { posicion: 1, jugadorId: 1, nombre: 'Lucas Ferreyra', eventosJugados: 1, total: 14,
    eventos: [{ eventoId: 7, puntos: 14, posicion: 1, valor: 14, descartada: false }] },
  { posicion: 2, jugadorId: 2, nombre: 'Martina Ríos', eventosJugados: 1, total: 7,
    eventos: [{ eventoId: 7, puntos: 7, posicion: 2, valor: 7, descartada: false }] },
]

interface Estado { ligas: Liga[]; ajustes: AjusteLiga[]; siguiente: number; pases: PasesEvento[]; clasificados: Clasificado[]; conclave: Clasificado[]; temporadas: Temporada[] }
let estado: Estado

const fecha = (id: number): Liga['fechas'][number] => {
  const e = EVENTOS.find((x) => x.id === id)!
  return { id, nombre: e.nombre, inicio: e.inicio, estado: e.estado, publicado: true, cupo: 16, anotados: 0 }
}

export function reiniciarLigas() {
  estado = {
    siguiente: 100,
    ajustes: [],
    // B23: una sola temporada abierta
    temporadas: [{ anio: 2027, abierta: true }],
    // B22: la lista pública
    clasificados: [{ jugadorId: 1, jugador: 'Rodrigo Alarcón', origen: 'LIGA', motivo: 'Clasificado en Liga de verano', creadoEn: null }],
    // B24: los del Cónclave
    conclave: [{ jugadorId: 3, jugador: 'Tomás Gil', origen: 'EVENTO', motivo: 'Puesto 1 en Clasificatorio Sur', creadoEn: null }],
    // B21: un regional terminado con 12 jugadores: 2 pases para confirmar
    pases: [{ eventoId: 50, evento: 'Regional Córdoba', tienda: 'Antigua', tipo: 'REGIONAL', jugaron: 12, cupos: 2, confirmados: false, temporada: 2027, destino: 'NACIONAL',
      propuestos: [{ posicion: 1, jugadorId: 1, nombre: 'Lucas Ferreyra' }, { posicion: 3, jugadorId: 3, nombre: 'Tomás Gil' }], yaTenian: [] }],
    ligas: [
      { id: 1, tiendaId: 2, tienda: 'Antigua', nombre: 'Liga de verano', arrancada: true, fechas: [fecha(7)],
        reglas: { victoria: 3, empate: 1, derrota: 0, descartes: 1, asistencia: 1, extraGanador: 2 },
        oficial: false, paseNacional: false, estado: 'APROBADO', motivoRechazo: null, cerrada: false, ...COMUN,
        propias: ['El que trae a alguien nuevo suma 1 punto.'], premios: [{ desde: 1, hasta: 1, descripcion: 'Caja de sobres' }] },
      // B17: una oficial esperando al admin
      { id: 2, tiendaId: 2, tienda: 'Antigua', nombre: 'Oficial 2027', arrancada: false, fechas: [],
        reglas: { victoria: 3, empate: 1, derrota: 0, descartes: 2, asistencia: 0, extraGanador: 0 },
        oficial: true, paseNacional: true, estado: 'PENDIENTE', motivoRechazo: null, cerrada: false, ...COMUN },
    ],
  }
}
reiniciarLigas()

const nueva = (liga: Liga, inicio: string): Liga['fechas'][number] => ({ id: estado.siguiente++, nombre: liga.nombre, inicio: `${inicio}:00-03:00`,
  estado: 'PROXIMA', publicado: false, cupo: liga.cupo, anotados: 0 })

function guardar(liga: Liga, { fechas, victoria, empate, derrota, descartes, asistencia, extraGanador, ...datos }: DatosLiga) {
  Object.assign(liga, datos, { reglas: { victoria, empate, derrota, descartes, asistencia, extraGanador }, motivoRechazo: null,
    estado: datos.oficial || datos.paseNacional ? 'PENDIENTE' : 'APROBADO' })
  if (fechas) liga.fechas = fechas.map((f) => nueva(liga, f))
}

function tabla(liga: Liga): TablaLiga {
  const ajustes = estado.ajustes.filter((a) => (a as AjusteLiga & { ligaId: number }).ligaId === liga.id)
  const filas = liga.fechas.some((f) => f.id === 7) ? FILAS.map((f) => ({ ...f, total: f.total + ajustes.filter((a) => a.jugadorId === f.jugadorId)
    .reduce((s, a) => s + a.puntos, 0) })) : []
  const finales = liga.cerrada ? filas.map((f, i) => ({ posicion: f.posicion, jugadorId: f.jugadorId, nombre: f.nombre, total: f.total,
    fechasJugadas: f.eventosJugados, clasificado: liga.paseNacional && i === 0 })) : []
  return { liga, filas, finales,
    ajustes: ajustes.map(({ id, jugadorId, jugador, puntos, motivo }) => ({ id, jugadorId, jugador, puntos, motivo })) }
}

export function handlersLigas(espera: number) {
  const esperar = () => (espera > 0 ? delay(espera) : undefined)
  const buscar = (id: unknown) => estado.ligas.find((l) => l.id === Number(id))
  return [
    http.get(url('/api/ligas'), async () => {
      await esperar()
      return HttpResponse.json(estado.ligas.filter((l) => l.estado === 'APROBADO' && !l.cerrada).map(tabla))
    }),
    http.get(url('/api/ligas/:id'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      return liga?.estado === 'APROBADO' ? HttpResponse.json(tabla(liga)) : noEncontrado(`No existe la liga ${params.id}`)
    }),
    http.get(url('/api/tiendas/:tiendaId/ligas'), async ({ params }) => {
      await esperar()
      return HttpResponse.json(estado.ligas.filter((l) => l.tiendaId === Number(params.tiendaId) && l.estado === 'APROBADO'))
    }),
    http.get(url('/api/tienda/ligas'), async () => {
      await esperar()
      return HttpResponse.json(estado.ligas.map((l) => ({ ...l, primero: tabla(l).filas[0]?.nombre ?? null, jugadores: tabla(l).filas.length })))
    }),
    http.get(url('/api/tienda/ligas/:id'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      return liga ? HttpResponse.json(tabla(liga)) : noEncontrado(`No existe la liga ${params.id}`)
    }),
    http.post(url('/api/tienda/ligas'), async ({ request }) => {
      await esperar()
      const liga = { id: estado.siguiente++, tiendaId: 2, tienda: 'Antigua', arrancada: false, cerrada: false, motivoRechazo: null, ...COMUN, fechas: [] } as unknown as Liga
      guardar(liga, (await request.json()) as DatosLiga)
      estado.ligas.unshift(liga)
      return HttpResponse.json(liga, { status: 201 })
    }),
    http.put(url('/api/tienda/ligas/:id'), async ({ params, request }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      guardar(liga, (await request.json()) as DatosLiga)
      return HttpResponse.json(liga)
    }),
    http.post(url('/api/tienda/ligas/:id/cerrar'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      if (liga.cerrada) return invalido('La liga ya está cerrada.')
      liga.cerrada = true
      liga.repechajePendiente = liga.paseNacional
      return HttpResponse.json(tabla(liga))
    }),
    http.post(url('/api/tienda/ligas/:id/reabrir'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      Object.assign(liga, { cerrada: false, repechajePendiente: false, repechajeId: null, repechajeInicio: null })
      return HttpResponse.json(tabla(liga))
    }),
    http.get(url('/api/tienda/ligas/:id/repechaje'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      return liga ? HttpResponse.json(tabla(liga).finales.filter((f) => !f.clasificado)) : noEncontrado(`No existe la liga ${params.id}`)
    }),
    // B20: arma el repechaje (en el mock, siempre con evento: el 1 de la lista)
    http.post(url('/api/tienda/ligas/:id/repechaje'), async ({ params, request }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      if (!liga.repechajePendiente) return invalido('El repechaje de esta liga ya se armó.')
      liga.repechajePendiente = false
      liga.repechajeId = 1
      liga.repechajeInicio = `${((await request.json()) as { inicio: string }).inicio}:00-03:00`
      return HttpResponse.json({ eventoId: 1, mensaje: 'Repechaje armado con 4 jugadores.' })
    }),
    // B23: en el mock los clasificados son todos de la temporada abierta; las cerradas no tienen
    http.get(url('/api/clasificados'), async ({ request }) => {
      await esperar()
      const params = new URL(request.url).searchParams
      const pedida = params.get('temporada')
      const lista = params.get('destino') === 'CONCLAVE' ? estado.conclave : estado.clasificados
      const abierta = estado.temporadas.find((t) => t.abierta)!.anio
      return HttpResponse.json(!pedida || Number(pedida) === abierta ? lista : [])
    }),
    http.get(url('/api/temporadas'), async () => {
      await esperar()
      return HttpResponse.json(estado.temporadas)
    }),
    http.post(url('/api/admin/temporadas/cerrar'), async () => {
      await esperar()
      const vieja = estado.temporadas.find((t) => t.abierta)!
      vieja.abierta = false
      const nueva = { anio: vieja.anio + 1, abierta: true }
      estado.temporadas.unshift(nueva)
      estado.clasificados = []
      estado.conclave = []
      return HttpResponse.json(nueva)
    }),
    // B22: en el mock el pase extra va siempre a Martina Ríos
    http.post(url('/api/admin/pases/extra'), async ({ request }) => {
      await esperar()
      const { eventoId, ligaId, motivo, destino } = (await request.json()) as PasesExtra
      if ((eventoId === null) === (ligaId === null)) return invalido('Elegí un evento o una liga.')
      const nuevo: Clasificado = { jugadorId: 2, jugador: 'Martina Ríos', origen: 'EXTRA', creadoEn: null,
        motivo: `Pase extra${motivo ? `: ${motivo}` : ''}` }
      ;(destino === 'CONCLAVE' ? estado.conclave : estado.clasificados).unshift(nuevo)
      return HttpResponse.json([nuevo])
    }),
    http.get(url('/api/admin/pases/para-confirmar'), async () => {
      await esperar()
      return HttpResponse.json(estado.pases.filter((p) => !p.confirmados))
    }),
    http.post(url('/api/admin/eventos/:id/pases'), async ({ params }) => {
      await esperar()
      const pases = estado.pases.find((p) => p.eventoId === Number(params.id))
      if (!pases) return noEncontrado(`No existe el evento ${params.id}`)
      if (pases.confirmados) return invalido('Los pases de este evento ya están confirmados.')
      pases.confirmados = true
      return HttpResponse.json(pases)
    }),
    http.get(url('/api/admin/ligas'), async () => {
      await esperar()
      return HttpResponse.json(estado.ligas.filter((l) => l.estado === 'APROBADO'))
    }),
    // B19: el admin arma un Entretienda con ligas aprobadas (sin guardar: devuelve lo que armaría)
    ...['post', 'put'].map((metodo) => http[metodo as 'post' | 'put'](url(metodo === 'post' ? '/api/admin/entretiendas' : '/api/admin/entretiendas/:id'),
      async ({ params, request }) => {
        await esperar()
        const { nombre, ligas } = (await request.json()) as { nombre: string; ligas: number[] }
        const elegidas = ligas.map((id) => buscar(id))
        if (elegidas.some((l) => !l || l.estado !== 'APROBADO')) return invalido('La liga no existe o no está aprobada.')
        return HttpResponse.json({ id: Number(params.id ?? 2), nombre: nombre.trim(), creadoEn: new Date().toISOString(),
          ligas: elegidas.map((l) => ({ id: l!.id, nombre: l!.nombre, tiendaId: l!.tiendaId, tienda: l!.tienda })) },
        { status: metodo === 'post' ? 201 : 200 })
      })),
    http.delete(url('/api/admin/entretiendas/:id'), async () => {
      await esperar()
      return new HttpResponse(null, { status: 204 })
    }),
    http.get(url('/api/admin/ligas/pendientes'), async () => {
      await esperar()
      return HttpResponse.json(estado.ligas.filter((l) => l.estado === 'PENDIENTE'))
    }),
    http.post(url('/api/admin/ligas/:id/:accion'), async ({ params, request }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      if (liga.estado !== 'PENDIENTE') return invalido('Esa liga no está esperando aprobación.')
      if (params.accion === 'aprobar') Object.assign(liga, { estado: 'APROBADO', motivoRechazo: null })
      else Object.assign(liga, { estado: 'RECHAZADO', motivoRechazo: ((await request.json()) as { motivo: string }).motivo })
      return HttpResponse.json(liga)
    }),
    http.post(url('/api/tienda/ligas/:id/fechas'), async ({ params, request }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      liga.fechas.push(nueva(liga, ((await request.json()) as { inicio: string }).inicio))
      return HttpResponse.json(liga)
    }),
    http.put(url('/api/tienda/ligas/:id/fechas/:eventoId'), async ({ params, request }) => {
      await esperar()
      const f = buscar(params.id)?.fechas.find((x) => x.id === Number(params.eventoId))
      if (!f) return noEncontrado(`No existe la fecha ${params.eventoId}`)
      f.inicio = `${((await request.json()) as { inicio: string }).inicio}:00-03:00`
      return HttpResponse.json(buscar(params.id))
    }),
    http.post(url('/api/tienda/ligas/:id/fechas/:eventoId/abrir'), async ({ params }) => {
      await esperar()
      const f = buscar(params.id)?.fechas.find((x) => x.id === Number(params.eventoId))
      if (!f) return noEncontrado(`No existe la fecha ${params.eventoId}`)
      f.publicado = true
      return HttpResponse.json(buscar(params.id))
    }),
    http.post(url('/api/tienda/ligas/:id/fechas/:eventoId'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      liga.fechas.push(fecha(Number(params.eventoId)))
      liga.arrancada = liga.fechas.some((f) => f.estado === 'EN_CURSO' || f.estado === 'TERMINADA')
      return HttpResponse.json(liga)
    }),
    http.delete(url('/api/tienda/ligas/:id/fechas/:eventoId'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      liga.fechas = liga.fechas.filter((f) => f.id !== Number(params.eventoId))
      return HttpResponse.json(liga)
    }),
    http.post(url('/api/tienda/ligas/:id/ajustes'), async ({ params, request }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      const { jugadorId, puntos, motivo } = (await request.json()) as { jugadorId: number; puntos: number; motivo: string }
      if (!puntos) return invalido('El ajuste tiene que sumar o restar algo.')
      const jugador = FILAS.find((f) => f.jugadorId === jugadorId)?.nombre ?? `#${jugadorId}`
      estado.ajustes.push({ id: estado.siguiente++, jugadorId, jugador, puntos, motivo, ligaId: liga.id } as AjusteLiga)
      return HttpResponse.json(tabla(liga))
    }),
    http.delete(url('/api/tienda/ligas/:id/ajustes/:ajusteId'), async ({ params }) => {
      await esperar()
      const liga = buscar(params.id)
      if (!liga) return noEncontrado(`No existe la liga ${params.id}`)
      estado.ajustes = estado.ajustes.filter((a) => a.id !== Number(params.ajusteId))
      return HttpResponse.json(tabla(liga))
    }),
  ]
}
