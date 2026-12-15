// Pantalla 1, Inicio: design/stitch/inicio_tabla_general (desktop) e inicio_tabla_general_mobile.
// Banner en vivo, cabecera con métricas, pestañas General/tiendas, podio, tabla, balance por tienda y reglas.

import { useSearchParams } from 'react-router'
import { useFechas, useFechasEnCurso, useTablaGeneral, useTablaTienda, useTiendas } from '../api/consultas'
import type { Fecha, Tabla, Tienda } from '../api/tipos'
import { BalanceTerritorial } from '../componentes/BalanceTerritorial'
import { useBalanceTiendas, type BalanceTienda } from '../torneo/balance'
import { BannerEnVivo } from '../componentes/BannerEnVivo'
import { PestanasTabla } from '../componentes/PestanasTabla'
import { Podio } from '../componentes/Podio'
import { Reglas } from '../componentes/Reglas'
import { TablaRanking } from '../componentes/TablaRanking'
import { useTitulo } from '../layout/useTitulo'
import { TEMPORADA } from '../layout/navegacion'
import { REGLA_GENERAL, REGLA_TIENDA } from '../torneo/reglas'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { Icono } from '../ui/Icono'
import { heraldica } from '../ui/tiendas'

export function Inicio() {
  const [params, setParams] = useSearchParams()
  const { data: tiendas = [] } = useTiendas()
  const tiendaElegida = tiendas.find((t) => t.id === Number(params.get('tabla'))) ?? null
  useTitulo(tiendaElegida ? `Tabla de ${tiendaElegida.nombre}` : undefined)

  const { data: enCurso } = useFechasEnCurso()
  const general = useTablaGeneral({ enVivo: (enCurso?.length ?? 0) > 0 })
  const deTienda = useTablaTienda(tiendaElegida?.id)
  const consulta = tiendaElegida ? deTienda : general
  const { data: fechas } = useFechas()
  const balance = useBalanceTiendas(tiendas)

  const elegir = (tiendaId: number | null) =>
    setParams(tiendaId === null ? {} : { tabla: String(tiendaId) }, { replace: true, preventScrollReset: true })

  return (
    <div className="flex flex-col w-full">
      <BannerEnVivo />
      <Cabecera tienda={tiendaElegida} general={general.data} fechas={fechas} balance={balance} />

      <section className="contenedor pb-space-xl">
        <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-space-md mb-6">
          <PestanasTabla tiendas={tiendas} activa={tiendaElegida?.id ?? null} elegir={elegir} />
          <span className="hidden md:flex items-center gap-2 font-label-sm text-label-sm uppercase tracking-widest text-outline">
            Orden: puntos <Icono nombre="arrow_downward" className="text-[14px] text-secondary" />
          </span>
        </div>

        {consulta.isPending ? (
          <Cargando texto="Cargando la tabla…" />
        ) : consulta.isError || !consulta.data ? (
          <MensajeError error={consulta.error} reintentar={() => void consulta.refetch()} />
        ) : consulta.data.filas.length === 0 ? (
          <Vacio titulo="Todavía no hay resultados">
            {tiendaElegida
              ? `Cuando termine la primera fecha de ${tiendaElegida.nombre}, su tabla aparece acá.`
              : 'Cuando se cargue la primera fecha, la tabla aparece acá.'}
          </Vacio>
        ) : (
          <>
            {/* Aviso de provisoria, justo arriba del podio */}
            {consulta.data.provisoria && (
              <div className="flex items-center gap-2 mb-space-sm px-3 py-2 bg-surface-container-low border-l-[3px] border-secondary text-on-surface-variant font-body-sm text-body-sm">
                <Icono nombre="hourglass_top" className="text-secondary text-[16px] shrink-0" />
                {tiendaElegida ? (
                  <span>Hay una fecha en curso: <strong className="text-primary font-medium">la tabla puede cambiar</strong> hasta que termine</span>
                ) : (
                  <span>Semana en curso: <strong className="text-primary font-medium">puntos provisorios</strong> hasta que cierre</span>
                )}
              </div>
            )}
            <Podio filas={consulta.data.filas} provisoria={consulta.data.provisoria} />
            <TablaRanking
              titulo={tiendaElegida ? `Tabla de ${tiendaElegida.nombre}` : 'Tabla general'}
              filas={consulta.data.filas}
              actualizada={consulta.dataUpdatedAt}
              refrescando={consulta.isFetching}
              refrescar={() => void consulta.refetch()}
            />
          </>
        )}
      </section>

      {tiendas.length > 0 && (
        <section className="w-full bg-surface-container-lowest py-space-xl">
          <div className="contenedor flex flex-col gap-space-xl">
            {balance ? <BalanceTerritorial balance={balance} /> : <Cargando texto="Cargando el balance…" />}
            <Reglas />
          </div>
        </section>
      )}
    </div>
  )
}

function Cabecera({ tienda, general, fechas, balance }: {
  tienda: Tienda | null
  general: Tabla | undefined
  fechas: Fecha[] | undefined
  balance: BalanceTienda[] | undefined
}) {
  const semana = fechas?.length ? Math.max(...fechas.map((f) => f.semana)) : null
  const jugadas = fechas?.filter((f) => f.estado === 'TERMINADA' || f.estado === 'EN_CURSO').length
  const lider = balance?.[0]?.puntos ? balance[0] : undefined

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
                {semana ? `Semana ${String(semana).padStart(2, '0')} / ` : ''}{TEMPORADA}
              </span>
            </div>
            <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface tracking-wide mt-1 flex items-center gap-3">
              {tienda && <span className={`w-3 h-3 rounded-full ${heraldica(tienda.regla).punto}`} />}
              {tienda ? `Tabla de ${tienda.nombre}` : 'Tabla general de posiciones'}
            </h1>
            <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
              {(tienda ? REGLA_TIENDA : REGLA_GENERAL).resumen}
            </p>
          </div>

          <div className="lg:col-span-4 grid grid-cols-3 gap-2">
            <Metrica titulo="Jugadores" valor={general?.filas.length} pie="En la general" />
            <Metrica titulo="Fechas" valor={jugadas} pie={semana ? `En ${semana} ${semana === 1 ? 'semana' : 'semanas'}` : 'Jugadas'} />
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

function Metrica({ titulo, valor, pie }: { titulo: string; valor: number | undefined; pie: string }) {
  return (
    <div className="bg-surface-container-low p-3 flex flex-col justify-between">
      <span className="font-label-sm text-label-sm uppercase text-outline">{titulo}</span>
      <span className="font-headline-md text-headline-md text-on-surface mt-1 datos">{valor ?? '—'}</span>
      <span className="font-body-sm text-body-sm text-on-surface-variant mt-1">{pie}</span>
    </div>
  )
}
