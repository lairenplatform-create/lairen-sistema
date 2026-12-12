// Pantalla 3, En vivo: design/stitch/torneo_en_vivo (desktop) y torneo_en_vivo_mobile.
// La fecha en curso con su standing y sus mesas, que se actualizan solos cada minuto.
// Sin la columna "Duelo en vivo / Sede / Otras mesas relevantes", y sin games ni BO3: cada mesa es a un partido.
// Solo aparece la tienda que está jugando (no las otras de la semana).

import { Link, useSearchParams } from 'react-router'
import { useFecha, useFechas, useFechasEnCurso, useTiendas } from '../api/consultas'
import type { Fecha, FechaDetalle, Tienda } from '../api/tipos'
import { VistaFecha } from '../componentes/fecha/VistaFecha'
import { useTitulo } from '../layout/useTitulo'
import { nombreRonda } from '../torneo/fecha'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'

export function EnVivo() {
  useTitulo('En vivo')
  const [params, setParams] = useSearchParams()
  const enCurso = useFechasEnCurso()
  const fecha = enCurso.data?.find((f) => f.id === Number(params.get('fecha'))) ?? enCurso.data?.[0]
  const detalle = useFecha(fecha?.id, { enVivo: true })

  if (enCurso.isPending) return <Cargando texto="Buscando fechas en curso…" />
  if (enCurso.isError) return <section className="contenedor py-space-xl"><MensajeError error={enCurso.error} reintentar={() => void enCurso.refetch()} /></section>
  if (!fecha) return <SinFechaEnCurso />

  const actual = detalle.data?.rondas.at(-1)
  const mesas = actual?.partidos.filter((p) => p.mesa !== null) ?? []
  const enJuego = mesas.filter((p) => p.resultado === 'EN_JUEGO').length

  return (
    <div className="contenedor py-space-lg flex flex-col gap-space-lg">
      {/* Cabecera */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-space-md">
        <div className="flex flex-col gap-2">
          <span className="flex items-center gap-2 font-label-sm text-label-sm uppercase tracking-widest text-primary-container">
            <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" />
            En vivo
          </span>
          <h1 className="font-display-hero-mobile text-display-hero-mobile md:font-display-hero md:text-display-hero text-on-surface">
            {(enCurso.data?.length ?? 0) > 1 ? 'Fechas en curso' : 'Fecha en curso'}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
            Standing provisorio y mesas de la ronda. Se actualiza solo cada minuto.
          </p>
        </div>
        <div className="flex bg-surface-container-low divide-x divide-surface-container-highest self-start lg:self-auto">
          <div className="px-space-md py-3 flex flex-col">
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Ronda</span>
            <span className="font-headline-sm text-headline-sm text-on-surface">{actual ? nombreRonda(actual.etiqueta) : '—'}</span>
          </div>
          <div className="px-space-md py-3 flex flex-col">
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Mesas en juego</span>
            <span className="font-headline-sm text-headline-sm text-primary-container datos">
              {detalle.data ? `${enJuego} / ${mesas.length}` : '—'}
            </span>
          </div>
        </div>
      </div>

      <TiendasEnVivo fecha={fecha} enCurso={enCurso.data ?? []} detalle={detalle.data}
        elegir={(id) => setParams({ fecha: String(id) }, { replace: true, preventScrollReset: true })} />

      {/* Aviso */}
      <div className="relative bg-surface-container-low p-space-md pl-6 flex items-center gap-space-md overflow-hidden">
        <div className="absolute top-0 left-0 w-1 h-full bg-primary-container" />
        <Icono nombre="info" className="text-primary-container shrink-0" />
        <div className="flex flex-col">
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">Resultados provisorios</span>
          <span className="font-body-md text-body-md text-on-surface-variant">
            Cambian con cada ronda y quedan fijos cuando termina la fecha. La tabla general ya los suma en vivo.
          </span>
        </div>
      </div>

      {detalle.isPending ? (
        <Cargando texto="Cargando la fecha…" />
      ) : detalle.isError || !detalle.data ? (
        <MensajeError error={detalle.error} reintentar={() => void detalle.refetch()} />
      ) : (
        <VistaFecha key={detalle.data.fecha.id} detalle={detalle.data} />
      )}
    </div>
  )
}

/** Solo las tiendas que están jugando ahora (si hay más de una, se elige cuál ver). */
function TiendasEnVivo({ fecha, enCurso, detalle, elegir }: {
  fecha: Fecha
  enCurso: Fecha[]
  detalle: FechaDetalle | undefined
  elegir: (id: number) => void
}) {
  const { data: tiendas = [] } = useTiendas()
  return (
    <div className={`grid grid-cols-1 gap-space-sm ${enCurso.length > 1 ? 'md:grid-cols-2 lg:grid-cols-3' : ''}`}>
      {enCurso.map((f) => {
        const tienda = tiendas.find((t) => t.id === f.tiendaId)
        if (!tienda) return null
        const actual = f.id === fecha.id
        return (
          <TarjetaEnVivo key={f.id} tienda={tienda} fecha={f} elegida={actual} detalle={actual ? detalle : undefined}
            elegir={enCurso.length > 1 ? () => elegir(f.id) : undefined} />
        )
      })}
    </div>
  )
}

function Encabezado({ tienda, etiqueta, claseEtiqueta }: { tienda: Tienda; etiqueta: string; claseEtiqueta: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <span className="flex items-center gap-2 min-w-0">
        <LogoTienda regla={tienda.regla} className="h-6 w-6" />
        <span className="font-label-md text-label-md uppercase tracking-wider text-on-surface truncate">{tienda.nombre}</span>
      </span>
      <span className={`shrink-0 px-2 py-0.5 font-label-sm text-label-sm uppercase tracking-widest ${claseEtiqueta}`}>{etiqueta}</span>
    </div>
  )
}

function TarjetaEnVivo({ tienda, fecha, elegida, detalle, elegir }: {
  tienda: Tienda
  fecha: Fecha
  elegida: boolean
  detalle: FechaDetalle | undefined
  elegir?: () => void
}) {
  const actual = detalle?.rondas.at(-1)
  const contenido = (
    <>
      <div className="absolute top-0 left-0 w-full h-0.5 bg-gradient-to-r from-transparent via-primary-container to-transparent" />
      <Encabezado tienda={tienda} etiqueta="● En vivo" claseEtiqueta="bg-primary-container/15 text-primary-container" />
      <span className="font-headline-sm text-headline-sm text-on-surface">
        Semana {fecha.semana}{actual ? ` • ${nombreRonda(actual.etiqueta)}` : ''}
      </span>
      <span className="flex items-center gap-2 bg-surface-container-lowest px-3 py-2 font-label-md text-label-md text-on-surface-variant">
        <Icono nombre="groups" className="text-[18px]" />
        {detalle ? `${detalle.standing.length} jugadores` : 'Cargando…'}
      </span>
    </>
  )
  const clase = `relative overflow-hidden p-space-md flex flex-col gap-space-sm bg-surface-container-low border ${
    elegida ? 'border-primary-container shadow-brasa' : 'border-transparent'
  }`
  return elegir ? (
    <button type="button" onClick={elegir} aria-pressed={elegida} className={`${clase} text-left`}>{contenido}</button>
  ) : (
    <div className={clase}>{contenido}</div>
  )
}

function SinFechaEnCurso() {
  const { data: proximas } = useFechas({ estado: 'PROXIMA' })
  const proxima = proximas?.at(-1)
  const m = proxima?.inicio ? momentoArgentina(proxima.inicio) : null

  return (
    <section className="contenedor py-space-xl flex flex-col items-center gap-space-md">
      <Icono nombre="local_fire_department" className="text-[40px] text-outline-variant" />
      <Vacio titulo="No hay ninguna fecha en curso">
        {proxima && m
          ? `La próxima es la de ${proxima.tienda}: ${m.dia.toLowerCase()} ${m.fecha} a las ${m.hora} hs.`
          : 'Cuando empiece una fecha, el standing y las mesas se ven acá en vivo.'}
      </Vacio>
      <Link to="/fechas"
        className="flex items-center gap-2 px-6 py-3 bg-primary-container hover:bg-inverse-primary text-on-primary font-label-md text-label-md uppercase tracking-wider shadow-brasa-fuerte transition-colors">
        <Icono nombre="event_available" className="text-[18px]" /> Ver fechas
      </Link>
    </section>
  )
}
