// Balance por tienda (pantalla de inicio): se arma con las tablas de cada tienda y el listado de eventos.

import { useQueries } from '@tanstack/react-query'
import { claves, useEventos } from '../api/consultas'
import { api } from '../api/endpoints'
import type { Tienda } from '../api/tipos'

export interface BalanceTienda {
  tienda: Tienda
  puntos: number
  jugadores: number
  eventos: number
}

/** Balance de cada tienda, ordenado de mayor a menor. undefined mientras carga. */
export function useBalanceTiendas(tiendas: Tienda[]): BalanceTienda[] | undefined {
  const tablas = useQueries({
    queries: tiendas.map((t) => ({
      queryKey: claves.tablaTienda(t.id),
      queryFn: ({ signal }: { signal: AbortSignal }) => api.tablaTienda(t.id, { signal }),
    })),
  })
  const { data: eventos } = useEventos()
  if (!eventos || tablas.some((t) => !t.data)) return undefined

  return tiendas
    .map((tienda, i) => {
      const filas = tablas[i].data!.filas
      return {
        tienda,
        puntos: filas.reduce((suma, f) => suma + f.total, 0),
        jugadores: filas.length,
        eventos: eventos.filter((f) => f.tiendaId === tienda.id && (f.estado === 'TERMINADA' || f.estado === 'EN_CURSO')).length,
      }
    })
    .sort((a, b) => b.puntos - a.puntos)
}

