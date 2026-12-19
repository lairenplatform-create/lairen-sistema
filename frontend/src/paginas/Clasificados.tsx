// B22: la lista pública de clasificados al Nacional: cada pase con de dónde salió, el más reciente primero.
// B24: abajo, los clasificados al Cónclave de Campeones.
// B23: la de la temporada abierta; con temporadas cerradas, un selector muestra las anteriores.
// El admin baja las dos listas juntas para Excel.

import { useState } from 'react'
import { Link } from 'react-router'
import { useClasificados, useTemporadas } from '../api/consultas'
import type { DestinoPase, OrigenPase } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useTitulo } from '../layout/useTitulo'
import { enlaceCsv } from '../ui/csv'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { botonChico } from './admin/estilos'

const ORIGEN: Record<OrigenPase, string> = { LIGA: 'Liga', REPECHAJE: 'Repechaje', EVENTO: 'Torneo', EXTRA: 'Pase extra', NACIONAL: 'Nacional' }

export function Clasificados() {
  useTitulo('Clasificados al Nacional')
  const esAdmin = useSesion()?.rol === 'ADMIN'
  const temporadas = useTemporadas().data ?? []
  const [elegida, setElegida] = useState<number>()
  const anio = elegida ?? temporadas.find((t) => t.abierta)?.anio
  return (
    <section className="contenedor py-space-lg flex flex-col gap-space-lg">
      <div className="flex flex-wrap items-end justify-between gap-space-sm">
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">
          Clasificados al Nacional{anio ? ` ${anio}` : ''}
        </h1>
        {esAdmin && <BajarExcel temporada={elegida} anio={anio} />}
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
      <Lista destino="NACIONAL" temporada={elegida} nombre="Clasificados" vacio="Los pases salen de las ligas, repechajes, regionales y Cups." />
      <h2 className="font-headline-md text-headline-md text-on-surface">Cónclave de Campeones{anio ? ` ${anio}` : ''}</h2>
      <Lista destino="CONCLAVE" temporada={elegida} nombre="Clasificados al Cónclave" vacio="Va el campeón de cada Clasificatorio." />
    </section>
  )
}

function BajarExcel({ temporada, anio }: { temporada: number | undefined; anio: number | undefined }) {
  const nacional = useClasificados('NACIONAL', temporada).data
  const conclave = useClasificados('CONCLAVE', temporada).data
  if (!anio || !nacional || !conclave || nacional.length + conclave.length === 0) return null
  const filas = [...nacional.map((c) => ({ ...c, a: 'Nacional' })), ...conclave.map((c) => ({ ...c, a: 'Cónclave' }))]
    .map((c) => [c.jugador, c.a, ORIGEN[c.origen], c.motivo,
      c.creadoEn ? new Date(c.creadoEn).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) : ''])
  return (
    <a href={enlaceCsv([['Jugador', 'Pase a', 'Origen', 'Motivo', 'Fecha'], ...filas])} download={`clasificados-${anio}.csv`} className={botonChico}>
      Bajar para Excel
    </a>
  )
}

function Lista({ destino, temporada, nombre, vacio }: { destino: DestinoPase; temporada: number | undefined; nombre: string; vacio: string }) {
  const lista = useClasificados(destino, temporada)
  return (
    <>
      {lista.isPending ? <Cargando /> : lista.isError ? <MensajeError error={lista.error} reintentar={() => void lista.refetch()} />
        : lista.data.length === 0 ? <Vacio titulo="Todavía no hay clasificados">{vacio}</Vacio>
        : (
          <table aria-label={nombre} className="w-full font-body-md text-body-md text-on-surface">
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
    </>
  )
}
