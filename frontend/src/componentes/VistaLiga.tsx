// La página de una liga y la del Entretienda, que son la misma: la tabla (cada jugador se abre y muestra sus fechas),
// las fechas (cada una se abre y muestra los primeros) y cómo suma. Al costado, cómo voy y la próxima fecha.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useMiCuenta, useMisInscripciones, useVivo } from '../api/consultas'
import { useSesion } from '../api/useSesion'
import { FilaPlegable } from './FilaPlegable'
import { nombreRonda } from '../torneo/evento'
import { comoVoy, puntos, type FechaLiga, type Renglon } from '../torneo/liga'
import { BOTON_PRINCIPAL } from '../ui/clases'
import { Vacio } from '../ui/Estados'
import { Chip, Pestanas } from '../ui/filtros'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { Volver } from '../ui/Volver'

const RENGLON = 'grid grid-cols-[34px_1fr_52px_56px] md:grid-cols-[34px_1fr_90px_90px] items-center gap-2 px-3 md:px-5 text-[15px]'
const GRUPO = 'font-headline-sm text-[22px] font-semibold'

export interface TablaDePuntos { nombre: string; filas: Renglon[]; reglas: [string, string][] }
export interface Proxima { eventoId: number; titulo: string; rotulo: string; inicio: string | null; donde?: string; enCurso: boolean }

export function VistaLiga({ titulo, donde, logo, avance, tablas, fechas, proxima, descripcion, sumaExtra, porSemana = false }: {
  titulo: string
  donde: ReactNode
  logo: ReactNode
  avance: ReactNode
  /** La primera es la principal: de ahí sale cómo voy. */
  tablas: TablaDePuntos[]
  fechas: FechaLiga[]
  proxima: Proxima | null
  descripcion?: string | null
  sumaExtra?: ReactNode
  porSemana?: boolean
}) {
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  const [ver, setVer] = useState<'tabla' | 'fechas' | 'suma'>('tabla')
  const [cual, setCual] = useState(0)
  const tabla = tablas[cual]
  const mia = tablas[0].filas.find((f) => f.id === miId)
  return (
    <div className="contenedor pt-5 pb-8 md:py-10 flex flex-col gap-5 md:gap-7">
      <header className="flex flex-col gap-4 md:gap-5.5">
        <Volver to="/ligas" />
        <div className="flex items-center gap-3.5 md:gap-6">
          {logo}
          <div className="min-w-0 flex flex-col gap-1 md:gap-1.5">
            <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-balance text-on-surface">{titulo}</h1>
            <p className="text-[15px] md:text-base text-on-surface-variant">{donde}</p>
          </div>
        </div>
        {avance && <div className="flex flex-wrap items-end gap-x-4.5 gap-y-2">{avance}</div>}
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,340px)] items-start gap-6 lg:gap-14">
        <div className="min-w-0 flex flex-col gap-4 md:gap-5">
          <Pestanas etiqueta="Qué ver de la liga" valor={ver} elegir={setVer}
            opciones={[{ valor: 'tabla', texto: 'Tabla' }, { valor: 'fechas', texto: 'Fechas' }, { valor: 'suma', texto: 'Cómo suma' }]} />
          {ver === 'tabla' && (
            <>
              {tablas.length > 1 && (
                <div role="group" aria-label="Qué tabla ver" className="flex flex-wrap gap-1.5">
                  {tablas.map((t, i) => <Chip key={t.nombre} activo={i === cual} elegir={() => setCual(i)}>{t.nombre}</Chip>)}
                </div>
              )}
              {tabla.filas.length === 0 ? <Vacio titulo="Todavía no hay resultados">Cuando termine la primera fecha, la tabla aparece acá.</Vacio>
                : <Tabla key={cual} filas={tabla.filas} miId={miId} porSemana={porSemana} />}
            </>
          )}
          {ver === 'fechas' && <Fechas fechas={fechas} />}
          {ver === 'suma' && <ComoSuma reglas={tabla.reglas} descripcion={descripcion}>{sumaExtra}</ComoSuma>}
        </div>
        {(mia || proxima) && (
          <div className="order-first lg:order-none flex flex-col gap-1 lg:gap-2">
            {mia && (
              <section aria-label="Cómo voy" className="flex items-center gap-4 p-4 md:px-7 md:py-6 bg-gradient-to-br from-secondary-container to-surface-container-low to-70%">
                <span className="font-headline-lg text-[48px] md:text-[60px] leading-none font-semibold text-primary lining-nums">{mia.posicion}.º</span>
                <span>
                  <strong className="block text-[17px] md:text-lg font-semibold">{puntos(mia.puntos)}</strong>
                  <span className="text-[15px] text-on-surface-variant">{comoVoy(tablas[0].filas, mia)}</span>
                </span>
              </section>
            )}
            {proxima && <ProximaFecha proxima={proxima} />}
          </div>
        )}
      </div>
    </div>
  )
}

function ProximaFecha({ proxima: p }: { proxima: Proxima }) {
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const juego = useMisInscripciones({ enabled: p.enCurso && esJugador }).data?.some((i) => i.evento.id === p.eventoId)
  const vivo = useVivo(p.enCurso ? p.eventoId : undefined).data
  const m = p.inicio ? momentoArgentina(p.inicio) : null
  return (
    <section aria-label="Próxima fecha" className="flex flex-wrap lg:flex-col items-center lg:items-stretch justify-between gap-x-4 gap-y-3 p-4 md:px-7 md:py-6 bg-surface-container-low">
      <span className="flex-[1_1_170px] flex flex-col gap-0.5">
        <span className={`font-body-sm text-body-sm ${p.enCurso ? 'text-primary' : 'text-on-surface-variant'}`}>{p.enCurso ? 'Se juega ahora' : p.rotulo}</span>
        <h2 className="font-headline-sm text-[22px] md:text-2xl font-semibold">{p.titulo}</h2>
        <span className="text-[15px] text-on-surface-variant">
          {p.enCurso ? vivo?.etiqueta && nombreRonda(vivo.etiqueta) : [m && `${m.largo}, ${m.hora}`, p.donde].filter(Boolean).join(', ')}
        </span>
      </span>
      <Link to={juego ? '/mesa' : `/eventos/${p.eventoId}`} className={BOTON_PRINCIPAL}>{juego ? 'Panel de partido' : 'Ver evento'}</Link>
    </section>
  )
}

function Tabla({ filas, miId, porSemana }: { filas: Renglon[]; miId: number | null | undefined; porSemana: boolean }) {
  const [abierto, setAbierto] = useState<number | string>()
  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <div aria-hidden="true" className={`${RENGLON} pb-2 !text-[13px] text-outline`}><span /><span>Jugador</span><span className="text-right">Fechas</span><span className="text-right">Puntos</span></div>
        <ol aria-label="Tabla de la liga">
          {filas.map((f) => {
            const yo = f.id !== null && f.id === miId
            const primero = f.posicion === 1
            const clave = f.id ?? f.nombre
            const on = clave === abierto
            return (
              <li key={clave} className={`border-t border-surface-container-highest ${yo ? 'bg-dorado-oscuro' : on ? 'bg-surface-container-low' : ''}`}>
                <button type="button" aria-expanded={on} onClick={() => setAbierto(on ? undefined : clave)}
                  aria-label={`${f.posicion}.º ${f.nombre}, ${f.fechas} ${f.fechas === 1 ? 'fecha' : 'fechas'}, ${puntos(f.puntos)}`}
                  className={`${RENGLON} w-full min-h-12 text-left datos`}>
                  <span className={`font-semibold ${primero ? 'text-primary' : 'text-outline'}`}>{f.posicion}</span>
                  <span className={`min-w-0 flex items-center gap-2 font-semibold ${primero ? 'text-primary' : ''}`}>
                    <span className="truncate">{f.nombre}</span>
                    {yo && <span className="font-normal text-primary-fixed">(vos)</span>}
                    {primero && <Icono nombre="crown" relleno className="text-[18px]" />}
                  </span>
                  <span className="text-right text-on-surface-variant">{f.fechas}</span>
                  <span className="text-right font-bold">{f.puntos}</span>
                </button>
                {on && (
                  <div className="flex flex-col gap-2 px-3 md:px-5 pt-0.5 pb-3.5">
                    <ul className={`grid gap-1 ${porSemana ? 'grid-cols-3' : 'grid-cols-[repeat(auto-fill,minmax(72px,1fr))] md:grid-cols-[repeat(auto-fill,minmax(100px,1fr))]'}`}>
                      {f.detalle.map((d) => (
                        <li key={d.rotulo} className="px-1 py-2 text-center bg-surface-container-lowest">
                          <span className="block text-xs text-outline">{d.rotulo}</span>
                          <span className={`block pt-0.5 text-base font-semibold ${d.fuera ? 'line-through decoration-2 decoration-error text-outline' : d.valor === 'Faltó' ? 'text-outline' : ''}`}>{d.valor}</span>
                        </li>
                      ))}
                    </ul>
                    {f.detalle.some((d) => d.fuera) && <span className="font-body-sm text-body-sm text-on-surface-variant">Las tachadas no cuentan.</span>}
                  </div>
                )}
              </li>
            )
          })}
        </ol>
      </div>
      <p className="text-[15px] text-on-surface-variant">Tocá un jugador para ver sus puntos en cada fecha.</p>
    </div>
  )
}

function Fechas({ fechas }: { fechas: FechaLiga[] }) {
  if (fechas.length === 0) return <Vacio titulo="Todavía no tiene fechas" />
  return (
    <ol aria-label="Fechas" className="flex flex-col gap-1">
      {fechas.map((f, i) => {
        const m = f.inicio ? momentoArgentina(f.inicio) : null
        const dia = m && `${m.numero} ${m.mes}`
        return (
          <li key={f.eventoId}>
            {f.grupo && f.grupo !== fechas[i - 1]?.grupo && <h2 className={`${GRUPO} ${i ? 'pt-5' : ''} pb-2`}>{f.grupo}</h2>}
            {f.estado === 'TERMINADA' ? (
              <FilaPlegable titulo={f.titulo} detalle={[dia, `${f.puestos.length} jugadores`].filter(Boolean).join(', ')} gano={f.puestos[0]?.nombre}
                primeros={f.puestos.slice(0, 8).map((p) => ({ ...p, dato: p.puntos }))} />
            ) : (
              <div className="flex items-center justify-between gap-3.5 min-h-14 px-3.5 md:px-5 py-2.5 border border-surface-container-highest">
                <span className="font-headline-sm text-xl">{f.titulo}</span>
                <span className={`font-body-sm text-body-sm ${f.estado === 'EN_CURSO' ? 'font-bold text-primary' : 'text-on-surface-variant'}`}>{f.estado === 'EN_CURSO' ? 'Se juega ahora' : dia}</span>
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}

function ComoSuma({ reglas, descripcion, children }: { reglas: [string, string][]; descripcion?: string | null; children?: ReactNode }) {
  return (
    <div className="flex flex-col gap-5 text-[15px]">
      {descripcion && <p className="leading-[22px] text-on-surface-variant whitespace-pre-line">{descripcion}</p>}
      <ul aria-label="Reglas">
        {reglas.map(([n, t]) => (
          <li key={t} className="grid grid-cols-[58px_1fr] items-center gap-2 min-h-19 py-2 border-b border-surface-container-highest">
            <span className="font-headline-md text-[34px] leading-none text-primary lining-nums">{n}</span>{t}
          </li>
        ))}
      </ul>
      <section>
        <h2 className={`${GRUPO} pb-2`}>Si terminan iguales</h2>
        <ol className="pl-5 list-decimal leading-[26px] text-on-surface-variant">
          <li>El que jugó contra rivales más fuertes.</li><li>El que le ganó al otro.</li><li>El que tuvo el mejor puesto en una fecha.</li>
        </ol>
      </section>
      <p className="text-on-surface-variant">Para entrar en la tabla alcanza con jugar una fecha.</p>
      {children}
    </div>
  )
}
