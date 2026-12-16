// Tabla de posiciones (en mobile, filas en tarjetas desde el 4°, porque el podio ya muestra el top 3). Sirve para la general y las de tienda.
// Sin la columna "Gremio" ni el récord: el back no los tiene en las tablas.

import { useState } from 'react'
import { Link } from 'react-router'
import type { FilaTabla } from '../api/tipos'
import { haceCuanto, inicial, porcentaje } from '../ui/formato'
import { Icono } from '../ui/Icono'

const VISIBLES = 10

const estiloPosicion: Record<number, string> = {
  1: 'bg-surface-container-highest text-secondary',
  2: 'bg-surface-container-highest text-on-surface',
  3: 'bg-surface-container-highest text-primary',
}

export function TablaRanking({ titulo, filas, actualizada, refrescando, refrescar }: {
  titulo: string
  filas: FilaTabla[]
  /** Momento (ms) de los datos, para "Actualizado hace X". */
  actualizada: number
  refrescando: boolean
  refrescar: () => void
}) {
  const [completa, setCompleta] = useState(false)
  const visibles = completa ? filas : filas.slice(0, VISIBLES)
  const sobran = filas.length > VISIBLES

  return (
    <div className="bg-surface-container-lowest">
      <div className="p-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm">
        <div className="flex items-center gap-space-sm">
          <Icono nombre="format_list_numbered" className="text-outline" />
          <h2 className="font-headline-sm text-headline-sm text-on-surface">
            {titulo}
            {!completa && sobran && <span className="text-outline"> · Top {VISIBLES}</span>}
          </h2>
        </div>
        <div className="flex items-center gap-3 font-body-sm text-body-sm text-outline">
          <span>Actualizado {haceCuanto(actualizada)}</span>
          <span>•</span>
          <button type="button" onClick={refrescar} disabled={refrescando} className="text-primary hover:underline flex items-center gap-1 disabled:opacity-60">
            <Icono nombre="sync" className={`text-[14px] ${refrescando ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>
      </div>

      {/* Desktop: tabla con todos (incluye el podio) */}
      <div className="hidden md:block w-full overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container text-outline font-label-sm text-label-sm uppercase tracking-widest">
              <th scope="col" className="py-3 px-4 w-16 text-center">Pos</th>
              <th scope="col" className="py-3 px-4">Jugador</th>
              <th scope="col" className="py-3 px-4 text-center">Eventos</th>
              <th scope="col" className="py-3 px-4 text-right">Pts totales</th>
              <th scope="col" className="py-3 px-4 text-right">OMW%</th>
              <th scope="col" className="py-3 px-4 w-12"><span className="sr-only">Perfil</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container-low">
            {visibles.map((fila) => (
              <tr key={fila.jugador.id} className="relative bg-surface-container-lowest hover:bg-surface-container transition-colors group">
                <td className="py-3.5 px-4 text-center">
                  {estiloPosicion[fila.posicion] ? (
                    <span className={`inline-flex items-center justify-center w-7 h-7 font-title-md text-title-md font-bold ${estiloPosicion[fila.posicion]}`}>
                      {fila.posicion}
                    </span>
                  ) : (
                    <span className="font-label-md text-label-md text-outline font-bold">{fila.posicion}</span>
                  )}
                </td>
                <td className="py-3.5 px-4">
                  <div className="flex items-center gap-3">
                    <Avatar nombre={fila.jugador.nombre} />
                    {/* El link cubre toda la fila (after:absolute) para que se pueda tocar en cualquier lado */}
                    <Link to={`/jugadores/${fila.jugador.id}`} className="font-title-md text-title-md text-on-surface font-medium group-hover:text-primary transition-colors after:absolute after:inset-0">
                      {fila.jugador.nombre}
                    </Link>
                  </div>
                </td>
                <td className="py-3.5 px-4 text-center font-body-md text-body-md text-on-surface-variant">{fila.eventosJugados}</td>
                <td className="py-3.5 px-4 text-right">
                  <span className={`font-title-md text-title-md font-semibold ${fila.posicion === 1 ? 'text-secondary' : 'text-on-surface'}`}>{fila.total}</span>
                </td>
                <td className="py-3.5 px-4 text-right font-body-md text-body-md text-on-surface">{porcentaje(fila.promedioOponente)}</td>
                <td className="py-3.5 px-4 text-right">
                  <Icono nombre="chevron_right" className="text-outline group-hover:text-primary text-[18px] transition-colors" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: tarjetas desde el 4° */}
      <div className="md:hidden px-space-sm pb-space-sm flex flex-col gap-space-xs">
        {filas.length > 3 && (
          <div className="flex items-center justify-between px-1 pb-1 font-label-sm text-label-sm uppercase tracking-widest text-outline">
            <span>Posiciones (4 – {Math.min(visibles.length, filas.length)})</span>
            <span>Pts / OMW</span>
          </div>
        )}
        {visibles.slice(3).map((fila) => (
          <Link key={fila.jugador.id} to={`/jugadores/${fila.jugador.id}`}
            className="flex items-center justify-between gap-space-sm bg-surface-container-low p-space-sm active:bg-surface-container transition-colors">
            <div className="flex items-center gap-space-sm min-w-0">
              <span className="w-6 text-center font-label-md text-label-md text-outline datos">{fila.posicion}</span>
              <Avatar nombre={fila.jugador.nombre} grande />
              <div className="flex flex-col min-w-0">
                <span className="font-body-lg text-body-lg text-on-surface font-semibold truncate">{fila.jugador.nombre}</span>
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
                  {fila.eventosJugados} {fila.eventosJugados === 1 ? 'evento' : 'eventos'}
                </span>
              </div>
            </div>
            <div className="flex flex-col items-end shrink-0 datos">
              <span className="font-headline-sm text-headline-sm text-secondary font-bold leading-tight">{fila.total}</span>
              <span className="font-body-sm text-body-sm text-outline">{porcentaje(fila.promedioOponente)}</span>
            </div>
          </Link>
        ))}
      </div>

      <div className="p-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-space-sm bg-surface-container-lowest">
        <span className="flex items-start gap-2 font-body-sm text-body-sm text-outline">
          <Icono nombre="info" className="text-[14px] mt-0.5" />
          Desempate: promedio de oponente › cara a cara › mejor puesto en un evento.
        </span>
        {sobran && (
          <button type="button" onClick={() => setCompleta((c) => !c)}
            className="self-start sm:self-auto px-3 py-1.5 bg-surface-container hover:bg-surface-container-high text-on-surface font-label-sm text-label-sm uppercase tracking-wider transition-colors">
            {completa ? `Ver solo el top ${VISIBLES}` : `Ver tabla completa (${filas.length} jugadores)`}
          </button>
        )}
      </div>
    </div>
  )
}

function Avatar({ nombre, grande = false }: { nombre: string; grande?: boolean }) {
  return (
    <span aria-hidden="true" className={`${grande ? 'w-10 h-10 text-headline-sm' : 'w-8 h-8 text-title-md'} shrink-0 bg-surface-container-high flex items-center justify-center font-serif text-secondary`}>
      {inicial(nombre)}
    </span>
  )
}
