// B22: la lista pública de clasificados al Nacional: cada pase con de dónde salió, el más reciente primero.
// B24: en la otra pestaña, los clasificados al Cónclave de Campeones.
// B23: la de la temporada abierta; con temporadas cerradas, un selector muestra las anteriores.
// El admin baja las dos listas juntas para Excel.

import { useState } from 'react'
import { Link } from 'react-router'
import { useClasificados, useMiCuenta, usePerfil, useTemporadas } from '../api/consultas'
import type { DestinoPase, OrigenPase } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useTitulo } from '../layout/useTitulo'
import { BOTON_CHICO } from '../ui/clases'
import { enlaceCsv } from '../ui/csv'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { Pestanas } from '../ui/filtros'

const ORIGEN: Record<OrigenPase, string> = { LIGA: 'Liga', REPECHAJE: 'Repechaje', EVENTO: 'Torneo', EXTRA: 'Pase extra', NACIONAL: 'Nacional' }

const COMO_SE_CLASIFICA = [
  ['Ligas', 'El campeón de cada liga con pase va al Nacional.'],
  ['Repechaje', 'Al terminar la liga, los 4 mejores sin pase (8 si jugaron 16 o más) juegan por un lugar más.'],
  ['Regionales', 'Según cuántos jueguen: hasta 8, un pase; hasta 16, 2; hasta 50, 4; hasta 100, 8; más de 100, 16.'],
  ['Winter Cup y Summer Cup', 'Dan 4 pases cada una.'],
  ['Nacional anterior', 'El campeón y el subcampeón ya tienen su lugar.'],
  ['Cónclave de Campeones', 'Va el campeón de cada Clasificatorio.'],
  ['Si ya tenías pase', 'Tu lugar baja al siguiente que no lo tenga.'],
]

export function Clasificados() {
  useTitulo('Clasificados')
  const sesion = useSesion()
  const temporadas = useTemporadas().data ?? []
  const [destino, setDestino] = useState<DestinoPase>('NACIONAL')
  const [elegida, setElegida] = useState<number>()
  const abierta = temporadas.find((t) => t.abierta)?.anio
  const anio = elegida ?? abierta
  const nacional = destino === 'NACIONAL'
  return (
    <section className="contenedor py-space-xl">
      <div className="max-w-[760px] mx-auto flex flex-col gap-6">
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">Clasificados</h1>
        <Pestanas etiqueta="Clasificados a" valor={destino} elegir={setDestino} opciones={[
          { valor: 'NACIONAL', texto: anio ? `Nacional ${anio}` : 'Nacional' }, { valor: 'CONCLAVE', texto: 'Cónclave' }]} />
        {sesion?.rol === 'JUGADOR' && anio === abierta && <MiPase nacional={nacional} />}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="font-headline-md text-[28px] leading-8 font-semibold text-on-surface">
            {nacional ? 'Al Nacional' : 'Al Cónclave de Campeones'}{anio ? ` ${anio}` : ''}
          </h2>
          <div className="flex items-end gap-3">
            {temporadas.length > 1 && (
              <label className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
                Temporada
                <select value={anio} onChange={(e) => setElegida(Number(e.target.value))} className="h-11 px-3 bg-surface-container-high text-on-surface text-[15px]">
                  {temporadas.map((t) => <option key={t.anio} value={t.anio}>{t.anio}{t.abierta ? ' (en curso)' : ''}</option>)}
                </select>
              </label>
            )}
            {sesion?.rol === 'ADMIN' && <BajarExcel temporada={elegida} anio={anio} />}
          </div>
        </div>
        {nacional ? <Lista key="n" destino="NACIONAL" temporada={elegida} nombre="Clasificados" vacio="Los pases salen de las ligas, repechajes, regionales y Cups." />
          : <Lista key="c" destino="CONCLAVE" temporada={elegida} nombre="Clasificados al Cónclave" vacio="Va el campeón de cada Clasificatorio." />}
        <details className="px-4 bg-surface-container-low">
          <summary className="min-h-12 flex items-center cursor-pointer text-[15px] font-semibold text-primary">Cómo se clasifica</summary>
          <dl className="pb-4 flex flex-col gap-3 text-sm">
            {COMO_SE_CLASIFICA.map(([t, p]) => <div key={t}><dt className="font-semibold">{t}</dt><dd className="text-on-surface-variant">{p}</dd></div>)}
          </dl>
        </details>
      </div>
    </section>
  )
}

/** Si ya clasifiqué en la temporada en curso, y cómo. */
function MiPase({ nacional }: { nacional: boolean }) {
  const perfil = usePerfil(useMiCuenta().data?.jugadorId ?? undefined).data
  if (!perfil) return null
  const motivos = nacional ? perfil.pasesNacional : perfil.pasesConclave
  return (
    <p className="px-4 py-3.5 bg-gradient-to-r from-secondary-container to-surface-container-low to-60% text-[15px]">
      <strong>{motivos.length ? 'Ya clasificaste.' : 'Todavía no clasificaste.'}</strong> {motivos.join(' · ')}
    </p>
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
    <a href={enlaceCsv([['Jugador', 'Pase a', 'Origen', 'Motivo', 'Fecha'], ...filas])} download={`clasificados-${anio}.csv`} className={BOTON_CHICO}>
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
          <table aria-label={nombre} className="w-full text-[15px]">
            <thead className="sr-only"><tr><th>Jugador</th><th>Cómo clasificó</th></tr></thead>
            <tbody>
              {lista.data.map((c, i) => (
                <tr key={`${c.jugadorId}-${i}`} className="border-t border-surface-container-highest">
                  <td className="h-12 py-2 pr-3 font-semibold"><Link to={`/jugadores/${c.jugadorId}`} className="hover:underline">{c.jugador}</Link></td>
                  <td className="py-2 text-right text-on-surface-variant">{c.motivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </>
  )
}
