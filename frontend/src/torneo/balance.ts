// Balance por tienda (pantalla de inicio): se arma con las tablas de las ligas del Entretienda (B19).

import { useQueries } from '@tanstack/react-query'
import { claves } from '../api/consultas'
import { api } from '../api/endpoints'
import type { Entretienda, Tienda } from '../api/tipos'

export interface BalanceTienda {
  tienda: Tienda
  puntos: number
  jugadores: number
  eventos: number
}

/** Balance de cada tienda del Entretienda, de mayor a menor. undefined mientras carga; vacío sin Entretienda. */
export function useBalanceTiendas(entretienda: Entretienda | null | undefined, tiendas: Tienda[]): BalanceTienda[] | undefined {
  const ligas = entretienda?.ligas ?? []
  const tablas = useQueries({
    queries: ligas.map((l) => ({
      queryKey: claves.tablaLiga(l.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.tablaLiga(l.id, { signal }),
    })),
  })
  if (entretienda === null) return []
  if (!entretienda || tablas.some((t) => !t.data)) return undefined

  const porTienda = new Map<number, BalanceTienda>()
  ligas.forEach((l, i) => {
    const tienda = tiendas.find((t) => t.id === l.tiendaId)
    if (!tienda) return
    const { liga, filas, finales } = tablas[i].data!
    const cuentan = liga.cerrada ? finales : filas
    const b = porTienda.get(tienda.id) ?? { tienda, puntos: 0, jugadores: 0, eventos: 0 }
    b.puntos += cuentan.reduce((suma, f) => suma + f.total, 0)
    b.jugadores += cuentan.length
    b.eventos += liga.fechas.filter((f) => f.estado === 'TERMINADA' || f.estado === 'EN_CURSO').length
    porTienda.set(tienda.id, b)
  })
  return [...porTienda.values()].sort((a, b) => b.puntos - a.puntos)
}
