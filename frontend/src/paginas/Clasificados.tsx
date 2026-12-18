// B22: la lista pública de clasificados al Nacional: cada pase con de dónde salió, el más reciente primero.
// B23: la de la temporada abierta; con temporadas cerradas, un selector muestra las anteriores.

import { useState } from 'react'
import { Link } from 'react-router'
import { useClasificados, useTemporadas } from '../api/consultas'
import type { OrigenPase } from '../api/tipos'
import { useTitulo } from '../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'

const ORIGEN: Record<OrigenPase, string> = { LIGA: 'Liga', REPECHAJE: 'Repechaje', EVENTO: 'Torneo', EXTRA: 'Pase extra', NACIONAL: 'Nacional' }

export function Clasificados() {
  useTitulo('Clasificados al Nacional')
  const temporadas = useTemporadas().data ?? []
  const [elegida, setElegida] = useState<number>()
  const anio = elegida ?? temporadas.find((t) => t.abierta)?.anio
  const lista = useClasificados(elegida)
  return (
    <section className="contenedor py-space-lg flex flex-col gap-space-lg">
      <div className="flex flex-wrap items-end justify-between gap-space-sm">
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">
          Clasificados al Nacional{anio ? ` ${anio}` : ''}
        </h1>
        {temporadas.length > 1 && (
          <label className="flex flex-col gap-1 font-label-sm text-label-sm text-outline">
            Temporada
            <select value={anio} onChange={(e) => setElegida(Number(e.target.value))}
              className="bg-surface-container text-on-surface font-body-md text-body-md px-2 py-1">
              {temporadas.map((t) => <option key={t.anio} value={t.anio}>{t.anio}{t.abierta ? ' (en curso)' : ''}</option>)}
            </select>
          </label>
        )}
      </div>
      {lista.isPending ? <Cargando /> : lista.isError ? <MensajeError error={lista.error} reintentar={() => void lista.refetch()} />
        : lista.data.length === 0 ? <Vacio titulo="Todavía no hay clasificados">Los pases salen de las ligas, repechajes, regionales y Cups.</Vacio>
        : (
          <table aria-label="Clasificados" className="w-full font-body-md text-body-md text-on-surface">
            <thead className="font-label-sm text-label-sm uppercase text-outline">
              <tr className="text-left"><th className="py-2 pr-2">Jugador</th><th className="py-2 px-2">Origen</th><th className="py-2 pl-2">Motivo</th></tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {lista.data.map((c, i) => (
                <tr key={`${c.jugadorId}-${i}`}>
                  <td className="py-2 pr-2"><Link to={`/jugadores/${c.jugadorId}`} className="hover:underline">{c.jugador}</Link></td>
                  <td className="py-2 px-2 text-secondary">{ORIGEN[c.origen]}</td>
                  <td className="py-2 pl-2 text-on-surface-variant">{c.motivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </section>
  )
}
