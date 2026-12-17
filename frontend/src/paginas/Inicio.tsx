// Inicio: la tabla general del último Entretienda (B19). /entretienda/:id muestra la de otro.
// Banner en vivo, cabecera con métricas, podio, tabla, balance por tienda, reglas y los Entretienda anteriores.

import { Link, useParams } from 'react-router'
import { useEntretiendas, useEventosEnCurso, useTablaEntretienda, useTablaGeneral, useTiendas } from '../api/consultas'
import type { Tabla } from '../api/tipos'
import { BalanceTerritorial } from '../componentes/BalanceTerritorial'
import { useBalanceTiendas, type BalanceTienda } from '../torneo/balance'
import { BannerEnVivo } from '../componentes/BannerEnVivo'
import { Podio } from '../componentes/Podio'
import { Reglas } from '../componentes/Reglas'
import { TablaRanking } from '../componentes/TablaRanking'
import { useTitulo } from '../layout/useTitulo'
import { REGLA_GENERAL } from '../torneo/reglas'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { Icono } from '../ui/Icono'
import { heraldica } from '../ui/tiendas'

export function Inicio() {
  const { entretiendaId } = useParams()
  const id = entretiendaId === undefined ? undefined : Number(entretiendaId)
  const { data: tiendas = [] } = useTiendas()

  const { data: enCurso } = useEventosEnCurso()
  const general = useTablaGeneral({ enVivo: (enCurso?.length ?? 0) > 0, enabled: id === undefined })
  const elegido = useTablaEntretienda(id)
  const consulta = id === undefined ? general : elegido
  const entretienda = consulta.data?.entretienda
  useTitulo(id === undefined ? undefined : entretienda?.nombre)
  const balance = useBalanceTiendas(consulta.data ? entretienda ?? null : undefined, tiendas)

  return (
    <div className="flex flex-col w-full">
      {id === undefined && <BannerEnVivo />}
      <Cabecera tabla={consulta.data} balance={balance} />

      <section className="contenedor pb-space-xl">
        {consulta.isPending ? (
          <Cargando texto="Cargando la tabla…" />
        ) : consulta.isError || !consulta.data ? (
          <MensajeError error={consulta.error} reintentar={() => void consulta.refetch()} />
        ) : consulta.data.filas.length === 0 ? (
          <Vacio titulo="Todavía no hay resultados">
            {entretienda
              ? 'Cuando termine la primera fecha de sus ligas, la tabla aparece acá.'
              : 'Cuando el admin arme el Entretienda y se juegue la primera fecha, la tabla aparece acá.'}
          </Vacio>
        ) : (
          <>
            {consulta.data.provisoria && (
              <div className="flex items-center gap-2 mb-space-sm px-3 py-2 bg-surface-container-low border-l-[3px] border-secondary text-on-surface-variant font-body-sm text-body-sm">
                <Icono nombre="hourglass_top" className="text-secondary text-[16px] shrink-0" />
                <span>Semana en curso: <strong className="text-primary font-medium">puntos provisorios</strong> hasta que cierre</span>
              </div>
            )}
            <Podio filas={consulta.data.filas} provisoria={consulta.data.provisoria} />
            <TablaRanking
              titulo="Tabla general"
              filas={consulta.data.filas}
              actualizada={consulta.dataUpdatedAt}
              refrescando={consulta.isFetching}
              refrescar={() => void consulta.refetch()}
            />
          </>
        )}
      </section>

      <section className="w-full bg-surface-container-lowest py-space-xl">
        <div className="contenedor flex flex-col gap-space-xl">
          {balance === undefined ? <Cargando texto="Cargando el balance…" /> : balance.length > 0 && <BalanceTerritorial balance={balance} />}
          <Reglas />
          <Anteriores actual={entretienda?.id} />
        </div>
      </section>
    </div>
  )
}

function Cabecera({ tabla, balance }: { tabla: Tabla | undefined; balance: BalanceTienda[] | undefined }) {
  const lider = balance?.[0]?.puntos ? balance[0] : undefined
  const fechas = balance?.reduce((s, b) => s + b.eventos, 0)

  return (
    <section className="w-full relative pt-space-xl pb-space-lg overflow-hidden">
      <div className="absolute -top-32 right-1/4 w-96 h-96 bg-primary-container/10 blur-[120px] pointer-events-none rounded-full" />
      <div className="absolute -bottom-20 left-10 w-72 h-72 bg-secondary/5 blur-[90px] pointer-events-none rounded-full" />
      <div className="contenedor relative">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-end">
          <div className="lg:col-span-8 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 bg-surface-container-high text-secondary-fixed font-label-sm text-label-sm uppercase tracking-widest flex items-center gap-1.5">
                <Icono nombre="shield" className="text-[14px]" />
                {tabla?.entretienda?.nombre ?? 'Entretienda'}
              </span>
            </div>
            <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface tracking-wide mt-1">
              Tabla general de posiciones
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">{REGLA_GENERAL.resumen}</p>
            {tabla?.entretienda && (
              <p className="font-body-sm text-body-sm text-on-surface-variant flex flex-wrap gap-x-3 gap-y-1">
                Suma: {tabla.entretienda.ligas.map((l) => (
                  <Link key={l.id} to={`/ligas/${l.id}`} className="text-primary hover:underline">{l.nombre} ({l.tienda})</Link>
                ))}
              </p>
            )}
          </div>

          <div className="lg:col-span-4 grid grid-cols-3 gap-2">
            <Metrica titulo="Jugadores" valor={tabla?.filas.length} pie="En la general" />
            <Metrica titulo="Fechas" valor={fechas} pie="Jugadas" />
            <div className="bg-surface-container-low p-3 flex flex-col justify-between relative overflow-hidden">
              <span className="font-label-sm text-label-sm uppercase text-outline">Tienda líder</span>
              {lider ? (
                <>
                  <span className="flex items-center gap-1.5 mt-1 min-w-0">
                    <span className={`w-2 h-2 shrink-0 rounded-full ${heraldica(lider.tienda.regla).punto}`} />
                    <span className="font-title-md text-title-md text-on-surface truncate">{lider.tienda.nombre}</span>
                  </span>
                  <span className="font-body-sm text-body-sm text-primary mt-1">{lider.puntos} pts</span>
                </>
              ) : (
                <span className="font-headline-md text-headline-md text-outline mt-1">—</span>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Los otros Entretienda, para ver sus tablas. */
function Anteriores({ actual }: { actual: number | undefined }) {
  const { data = [] } = useEntretiendas()
  const otros = data.filter((e) => e.id !== actual)
  if (otros.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <h2 className="font-title-md text-title-md text-on-surface">Otros Entretienda</h2>
      <ul className="flex flex-wrap gap-2">
        {otros.map((e) => (
          <li key={e.id}>
            <Link to={data[0].id === e.id ? '/' : `/entretienda/${e.id}`} className="px-3 py-1.5 bg-surface-container-low text-primary hover:underline font-body-sm text-body-sm">
              {e.nombre}{data[0].id === e.id ? ' (actual)' : ''}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Metrica({ titulo, valor, pie }: { titulo: string; valor: number | undefined; pie: string }) {
  return (
    <div className="bg-surface-container-low p-3 flex flex-col justify-between">
      <span className="font-label-sm text-label-sm uppercase text-outline">{titulo}</span>
      <span className="font-headline-md text-headline-md text-on-surface mt-1 datos">{valor ?? '—'}</span>
      <span className="font-body-sm text-body-sm text-on-surface-variant mt-1">{pie}</span>
    </div>
  )
}
