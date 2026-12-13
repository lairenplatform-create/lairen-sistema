// Banner "En vivo": design/stitch/inicio_tabla_general (Live Tournament Marquee Rail) y su versión mobile.
// Si hay una fecha en curso, la muestra; si no, anuncia la próxima fecha cargada (si hay).

import { Link } from 'react-router'
import { useFecha, useFechas, useFechasEnCurso, useTiendas } from '../api/consultas'
import type { Fecha } from '../api/tipos'
import { nombreRonda, proximaFecha } from '../torneo/fecha'
import { diaCorto, momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { heraldica } from '../ui/tiendas'

export function BannerEnVivo() {
  const { data: enCurso } = useFechasEnCurso()
  const { data: proximas } = useFechas({ estado: 'PROXIMA' })
  const fecha = enCurso?.[0]
  const { data: detalle } = useFecha(fecha?.id, { enVivo: true })
  if (!fecha) {
    // hasta que respondan las dos consultas no se muestra nada (para no parpadear)
    if (!enCurso || !proximas) return null
    const proxima = proximaFecha(proximas)
    return proxima ? <BannerProxima fecha={proxima} otras={proximas.length - 1} /> : <BannerSinFechas />
  }

  const ultima = detalle?.rondas.at(-1)
  const mesasEnJuego = ultima?.partidos.filter((p) => p.resultado === 'EN_JUEGO').length ?? 0
  const otras = (enCurso?.length ?? 1) - 1
  const ronda = ultima ? nombreRonda(ultima.etiqueta) : 'Por empezar'

  return (
    <section aria-label="Fecha en vivo" className="w-full bg-surface-container-lowest relative overflow-hidden py-3">
      <div className="absolute inset-0 bg-gradient-to-r from-primary-container/15 via-secondary/5 to-transparent pointer-events-none" />
      <div className="contenedor flex items-center justify-between gap-space-sm relative z-10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex items-center justify-center w-8 h-8 shrink-0 bg-surface-container-high rounded-full shadow-[0_0_12px_rgba(255,107,43,0.35)]">
            <Icono nombre="local_fire_department" relleno className="text-primary-container animate-pulse" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-secondary animate-ping" />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0">
            <span className="font-label-md text-label-md uppercase tracking-widest text-primary-container font-bold">
              En vivo<span className="sm:hidden"> • {fecha.tienda}</span>
            </span>
            <span className="hidden sm:inline text-outline-variant font-body-sm">•</span>
            <span className="font-body-sm text-body-sm sm:font-headline-sm sm:text-headline-sm text-on-surface tracking-wide truncate">
              <span className="hidden sm:inline">{fecha.tienda} — </span>
              {ronda}
              {otras > 0 && <span className="text-outline"> (+{otras} más)</span>}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          {mesasEnJuego > 0 && (
            <span className="hidden md:flex items-center gap-2 text-on-surface-variant font-body-sm text-body-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-secondary-fixed-dim" />
              {mesasEnJuego} {mesasEnJuego === 1 ? 'mesa en juego' : 'mesas en juego'}
            </span>
          )}
          <Link
            to="/en-vivo"
            className="group px-2.5 py-1.5 sm:px-4 sm:py-2 bg-primary-container hover:bg-inverse-primary text-on-primary font-label-sm text-label-sm sm:font-label-md sm:text-label-md uppercase tracking-wider flex items-center gap-2 shadow-brasa-fuerte transition-all duration-300"
          >
            <span>Ver<span className="hidden sm:inline"> fecha en vivo</span></span>
            <Icono nombre="bolt" className="text-[16px] group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/** Ni en vivo ni próximas: banner apagado, en gris. */
function BannerSinFechas() {
  return (
    <section aria-label="Sin fechas publicadas" className="w-full bg-surface-container-lowest py-3">
      <div className="contenedor flex items-center gap-3">
        <div className="flex items-center justify-center w-8 h-8 shrink-0 bg-surface-container-high rounded-full">
          <Icono nombre="event_upcoming" className="text-outline" />
        </div>
        <span className="font-label-md text-label-md uppercase tracking-widest text-outline">
          Todavía no hay fechas publicadas
        </span>
      </div>
    </section>
  )
}

/** Sin nada en vivo: anuncia la próxima fecha cargada, con su tienda, día y horario. */
function BannerProxima({ fecha, otras }: { fecha: Fecha; otras: number }) {
  const { data: tiendas } = useTiendas()
  const regla = tiendas?.find((t) => t.id === fecha.tiendaId)?.regla
  const h = heraldica(regla)
  const momento = fecha.inicio ? momentoArgentina(fecha.inicio) : null
  const cuando = momento ? `${momento.dia} ${momento.fecha} · ${momento.hora} hs` : diaCorto(fecha.dia)

  return (
    <section aria-label="Nueva fecha" className="w-full bg-surface-container-lowest relative overflow-hidden py-3">
      <div className="absolute inset-0 bg-gradient-to-r from-secondary/10 via-secondary/5 to-transparent pointer-events-none" />
      <div className="contenedor flex items-center justify-between gap-space-sm relative z-10">
        <div className="flex items-center gap-3 min-w-0">
          <LogoTienda regla={regla} className="h-8 w-8 shrink-0" />
          <div className="flex flex-col md:flex-row md:items-center md:gap-2 min-w-0">
            <span className="font-label-md text-label-md uppercase tracking-widest text-secondary font-bold">
              Nueva fecha<span className="md:hidden"> • <span className={h.texto}>{fecha.tienda}</span></span>
            </span>
            <span className="hidden md:inline text-outline-variant font-body-sm">•</span>
            <span className="font-body-sm text-body-sm md:font-headline-sm md:text-headline-sm text-on-surface tracking-wide truncate">
              <span className={`hidden md:inline ${h.texto}`}>{fecha.tienda} — </span>
              {cuando || `Semana ${fecha.semana}`}
              {otras > 0 && <span className="text-outline"> (+{otras} más)</span>}
            </span>
          </div>
        </div>
        <Link
          to={`/fechas/${fecha.id}`}
          className="group shrink-0 px-2.5 py-1.5 sm:px-4 sm:py-2 bg-secondary-container hover:bg-secondary text-on-secondary-container hover:text-on-secondary font-label-sm text-label-sm sm:font-label-md sm:text-label-md uppercase tracking-wider flex items-center gap-2 transition-all duration-300"
        >
          <span>Ver fecha</span>
          <Icono nombre="arrow_forward" className="text-[16px] group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </section>
  )
}
