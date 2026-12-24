// B22: la lista pública de clasificados al Nacional: cada pase con de dónde salió, el más reciente primero.
// B24: en la otra pestaña, los clasificados al Cónclave de Campeones.
// B23: la de la temporada abierta; con temporadas cerradas, un selector muestra las anteriores.
// El admin baja las dos listas juntas para Excel.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useClasificados, useEventosPorJugar, useLigasAbiertas, useMiCuenta, usePerfil, useTemporadas } from '../api/consultas'
import type { DestinoPase, Evento, OrigenPase, TablaLiga } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useTitulo } from '../layout/useTitulo'
import { porJugar } from '../torneo/evento'
import { BOTON_PRINCIPAL } from '../ui/clases'
import { enlaceCsv } from '../ui/csv'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { Pestanas } from '../ui/filtros'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'

const ORIGEN: Record<OrigenPase, string> = { LIGA: 'Liga', REPECHAJE: 'Repechaje', EVENTO: 'Torneo', EXTRA: 'Pase extra', NACIONAL: 'Nacional' }

const COMO_SE_CLASIFICA = [
  ['Ligas oficiales', 'El campeón va directo. Al terminar, los 4 u 8 mejores sin pase juegan un repechaje por un lugar más.'],
  ['Regionales', 'Según cuántos jueguen: hasta 8, 1 pase; de 9 a 16, 2; de 17 a 50, 4; de 51 a 100, 8; 101 o más, 16.'],
  ['Winter Cup y Summer Cup', '4 pases cada una.'],
  ['Nacional anterior', 'El campeón y el subcampeón ya tienen su lugar.'],
  ['Si ya tenías pase', 'Tu lugar baja al siguiente que no lo tenga.'],
]
const COMO_AL_CONCLAVE = [
  ['Clasificatorios', 'Solo el campeón va al Cónclave, sin importar cuántos jueguen.'],
  ['Copas', 'Dan pase gratis a un Clasificatorio.'],
]

export function Clasificados() {
  return <section className="contenedor pt-5 pb-8 md:py-10"><ListasDeClasificados /></section>
}

/** Lo mismo para todos; el admin además baja el Excel, y en su panel suma `children` al final. */
export function ListasDeClasificados({ children }: { children?: ReactNode }) {
  useTitulo('Clasificados')
  const sesion = useSesion()
  const temporadas = useTemporadas().data ?? []
  const [destino, setDestino] = useState<DestinoPase>('NACIONAL')
  const [elegida, setElegida] = useState<number>()
  const abierta = temporadas.find((t) => t.abierta)?.anio
  const anio = elegida ?? abierta
  const nacional = destino === 'NACIONAL'
  const excel = sesion?.rol === 'ADMIN' && <BajarExcel temporada={elegida} anio={anio} />
  return (
    <div className="max-w-[760px] mx-auto flex flex-col gap-4 md:gap-6">
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">Clasificados</h1>
      <Pestanas etiqueta="Clasificados a" valor={destino} elegir={setDestino} opciones={[
        { valor: 'NACIONAL', texto: anio ? `Nacional ${anio}` : 'Nacional' }, { valor: 'CONCLAVE', texto: 'Cónclave' }]} />
      {sesion?.rol === 'JUGADOR' && anio === abierta && <MiPase nacional={nacional} />}
      {temporadas.length > 1 && (
        <label className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
          Temporada
          <select value={anio} onChange={(e) => setElegida(Number(e.target.value))} className="h-11 px-3 bg-surface-container-high text-on-surface text-[15px]">
            {temporadas.map((t) => <option key={t.anio} value={t.anio}>{t.anio}{t.abierta ? ' (en curso)' : ''}</option>)}
          </select>
        </label>
      )}
      {nacional ? <Lista excel={excel} key="n" destino="NACIONAL" temporada={elegida} nombre="Clasificados" titulo={`Al Nacional ${anio ?? ''}`} vacio="Los pases salen de las ligas, repechajes, regionales y Cups." />
        : <Lista excel={excel} key="c" destino="CONCLAVE" temporada={elegida} nombre="Clasificados al Cónclave" titulo="Al Cónclave de Campeones" vacio="Va el campeón de cada Clasificatorio." />}
      <details className="group px-4 bg-surface-container-low">
        <summary className="min-h-12 flex items-center justify-between cursor-pointer text-[15px] font-semibold text-primary">Cómo se clasifica<Icono nombre="expand_more" className="group-open:rotate-180" /></summary>
        <dl className="pb-4 flex flex-col gap-3 text-sm">
          {(nacional ? COMO_SE_CLASIFICA : COMO_AL_CONCLAVE).map(([t, p]) => <div key={t}><dt className="font-semibold">{t}</dt><dd className="text-on-surface-variant">{p}</dd></div>)}
        </dl>
      </details>
      {children}
    </div>
  )
}

/** Si ya clasifiqué en la temporada en curso, y cómo. */
function MiPase({ nacional }: { nacional: boolean }) {
  const perfil = usePerfil(useMiCuenta().data?.jugadorId ?? undefined).data
  const motivos = (nacional ? perfil?.pasesNacional : perfil?.pasesConclave) ?? []
  const buscar = !!perfil && !motivos.length // al que ya clasificó no hace falta decirle cómo viene
  const ligas = useLigasAbiertas({ enabled: buscar && nacional }).data ?? []
  const eventos = useEventosPorJugar({ enabled: buscar && !nacional }).data ?? []
  if (!perfil) return null
  const falta = nacional ? comoVengo(ligas, perfil.id) : proximoClasificatorio(eventos)
  return (
    <p className="px-4 py-3.5 bg-gradient-to-r from-secondary-container to-surface-container-low to-60% text-[15px]">
      <strong>{motivos.length ? 'Ya clasificaste.' : 'Todavía no clasificaste.'}</strong> {motivos.length ? `${motivos.join('. ')}.` : falta}
    </p>
  )
}

/** "Vas 3.º en la Liga de los viernes: si termina así, jugás el repechaje.", por la liga con pase en la que mejor vengo. */
function comoVengo(ligas: TablaLiga[], yo: number) {
  const [mejor] = ligas.filter((t) => t.liga.paseNacional)
    .flatMap(({ liga, filas }) => filas.filter((f) => f.jugadorId === yo).map((f) => ({ nombre: liga.nombre, posicion: f.posicion, jugadores: filas.length })))
    .sort((a, b) => a.posicion - b.posicion)
  if (!mejor) return ''
  const alRepechaje = (mejor.jugadores >= 16 ? 8 : 4) + 1 // los que siguen al campeón
  const asi = mejor.posicion === 1 ? ': si termina así, vas directo' : mejor.posicion <= alRepechaje ? ': si termina así, jugás el repechaje' : ''
  return `Vas ${mejor.posicion}.º en ${mejor.nombre}${asi}.`
}

function proximoClasificatorio(eventos: Evento[]) {
  const e = porJugar(eventos).find((x) => x.tipo === 'CLASIFICATORIO' && x.inicio)
  return e ? `El próximo es ${e.nombre}, el ${momentoArgentina(e.inicio!).largo.toLowerCase()}.` : ''
}

function BajarExcel({ temporada, anio }: { temporada: number | undefined; anio: number | undefined }) {
  const nacional = useClasificados('NACIONAL', temporada).data
  const conclave = useClasificados('CONCLAVE', temporada).data
  if (!anio || !nacional || !conclave || nacional.length + conclave.length === 0) return null
  const filas = [...nacional.map((c) => ({ ...c, a: 'Nacional' })), ...conclave.map((c) => ({ ...c, a: 'Cónclave' }))]
    .map((c) => [c.jugador, c.a, ORIGEN[c.origen], c.motivo,
      c.creadoEn ? new Date(c.creadoEn).toLocaleDateString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' }) : ''])
  return (
    <a href={enlaceCsv([['Jugador', 'Pase a', 'Origen', 'Motivo', 'Fecha'], ...filas])} download={`clasificados-${anio}.csv`} className={`${BOTON_PRINCIPAL} md:self-start gap-3`}>
      <Icono nombre="download" className="text-[20px]" /> Descargar Excel
    </a>
  )
}

function Lista({ destino, temporada, nombre, titulo, vacio, excel }: { excel: ReactNode; destino: DestinoPase; temporada: number | undefined; nombre: string; titulo: string; vacio: string }) {
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  const lista = useClasificados(destino, temporada)
  return (
    <>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-headline-md text-[22px] md:text-[28px] leading-8 font-semibold text-on-surface">{titulo.trim()}</h2>
        {!!lista.data?.length && (
          <span className="text-[15px] text-on-surface-variant">
            <span className="font-headline-md text-[26px] md:text-[28px] text-primary lining-nums">{lista.data.length}</span> {lista.data.length === 1 ? 'clasificado' : 'clasificados'}
          </span>
        )}
      </div>
      {excel}
      {lista.isPending ? <Cargando /> : lista.isError ? <MensajeError error={lista.error} reintentar={() => void lista.refetch()} />
        : lista.data.length === 0 ? <Vacio titulo="Todavía no hay clasificados">{vacio}</Vacio>
        : (
          <table aria-label={nombre} className="w-full text-[15px]">
            <thead className="sr-only"><tr><th>Jugador</th><th>Cómo clasificó</th></tr></thead>
            <tbody>
              {lista.data.map((c, i) => (
                <tr key={`${c.jugadorId}-${i}`} className="border-t border-surface-container-highest">
                  <td className="h-12 py-2 pr-3 font-semibold"><Link to={`/jugadores/${c.jugadorId}`} className={`hover:underline ${c.jugadorId === miId ? 'text-primary' : ''}`}>{c.jugadorId === miId ? 'Vos' : c.jugador}</Link></td>
                  <td className="py-2 text-right text-on-surface-variant">{c.motivo}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
    </>
  )
}
