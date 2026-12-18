// B22: la lista pública de clasificados al Nacional: cada pase con de dónde salió, el más reciente primero.

import { Link } from 'react-router'
import { useClasificados } from '../api/consultas'
import type { OrigenPase } from '../api/tipos'
import { useTitulo } from '../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'

const ORIGEN: Record<OrigenPase, string> = { LIGA: 'Liga', REPECHAJE: 'Repechaje', EVENTO: 'Torneo', EXTRA: 'Pase extra' }

export function Clasificados() {
  useTitulo('Clasificados al Nacional')
  const lista = useClasificados()
  return (
    <section className="contenedor py-space-lg flex flex-col gap-space-lg">
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">Clasificados al Nacional</h1>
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
