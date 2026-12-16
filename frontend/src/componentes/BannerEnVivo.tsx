// Banner "En vivo".
// Si hay un evento en curso, la muestra; si no, anuncia el próximo evento cargado (si hay).

import { Link } from 'react-router'
import { useEvento, useEventos, useEventosEnCurso, useTiendas } from '../api/consultas'
import type { Evento } from '../api/tipos'
import { nombreEvento, nombreRonda, proximaEvento } from '../torneo/evento'
import { diaCorto, momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { heraldica } from '../ui/tiendas'

export function BannerEnVivo() {
  const { data: enCurso } = useEventosEnCurso()
  const { data: proximas } = useEventos({ estado: 'PROXIMA' })
  const evento = enCurso?.[0]
  const { data: detalle } = useEvento(evento?.id, { enVivo: true })
  if (!evento) {
    // hasta que respondan las dos consultas no se muestra nada (para no parpadear)
    if (!enCurso || !proximas) return null
    const proxima = proximaEvento(proximas)
    return proxima ? <BannerProxima evento={proxima} otras={proximas.length - 1} /> : <BannerSinEventos />
  }

  const ultima = detalle?.rondas.at(-1)
  const mesasEnJuego = ultima?.partidos.filter((p) => p.resultado === 'EN_JUEGO').length ?? 0
  const otras = (enCurso?.length ?? 1) - 1
  const ronda = ultima ? nombreRonda(ultima.etiqueta) : 'Por empezar'

  return (
    <section aria-label="Evento en vivo" className="w-full bg-surface-container-lowest relative overflow-hidden py-3">
      <div className="absolute inset-0 bg-gradient-to-r from-primary-container/15 via-secondary/5 to-transparent pointer-events-none" />
      <div className="contenedor flex items-center justify-between gap-space-sm relative z-10">
        <div className="flex items-center gap-3 min-w-0">
          <div className="relative flex items-center justify-center w-8 h-8 shrink-0 bg-surface-container-high rounded-full shadow-[0_0_12px_rgba(255,107,43,0.35)]">
            <Icono nombre="local_fire_department" relleno className="text-primary-container animate-pulse" />
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-secondary animate-ping" />
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2 min-w-0">
            <span className="font-label-md text-label-md uppercase tracking-widest text-primary-container font-bold">
              En vivo<span className="sm:hidden"> • {evento.tienda}</span>
            </span>
            <span className="hidden sm:inline text-outline-variant font-body-sm">•</span>
            <span className="font-body-sm text-body-sm sm:font-headline-sm sm:text-headline-sm text-on-surface tracking-wide truncate">
              <span className="hidden sm:inline">{evento.tienda} — </span>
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
            <span>Ver<span className="hidden sm:inline"> evento en vivo</span></span>
            <Icono nombre="bolt" className="text-[16px] group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>
    </section>
  )
}

/** Ni en vivo ni próximas: banner apagado, en gris. */
function BannerSinEventos() {
  return (
    <section aria-label="Sin eventos publicados" className="w-full bg-surface-container-lowest py-3">
      <div className="contenedor flex items-center gap-3">
        <div className="flex items-center justify-center w-8 h-8 shrink-0 bg-surface-container-high rounded-full">
          <Icono nombre="event_upcoming" className="text-outline" />
        </div>
        <span className="font-label-md text-label-md uppercase tracking-widest text-outline">
          Todavía no hay eventos publicados
        </span>
      </div>
    </section>
  )
}

/** Sin nada en vivo: anuncia el próximo evento cargado, con su tienda, día y horario. */
function BannerProxima({ evento, otras }: { evento: Evento; otras: number }) {
  const { data: tiendas } = useTiendas()
  const regla = tiendas?.find((t) => t.id === evento.tiendaId)?.regla
  const h = heraldica(regla)
  const momento = evento.inicio ? momentoArgentina(evento.inicio) : null
  const cuando = momento ? `${momento.dia} ${momento.evento} · ${momento.hora} hs` : diaCorto(evento.dia)

  return (
    <section aria-label="Nuevo evento" className="w-full bg-surface-container-lowest relative overflow-hidden py-3">
      <div className="absolute inset-0 bg-gradient-to-r from-secondary/10 via-secondary/5 to-transparent pointer-events-none" />
      <div className="contenedor flex items-center justify-between gap-space-sm relative z-10">
        <div className="flex items-center gap-3 min-w-0">
          <LogoTienda regla={regla} className="h-8 w-8 shrink-0" />
          <div className="flex flex-col md:flex-row md:items-center md:gap-2 min-w-0">
            <span className="font-label-md text-label-md uppercase tracking-widest text-secondary font-bold">
              Nuevo evento<span className="md:hidden"> • <span className={h.texto}>{evento.tienda}</span></span>
            </span>
            <span className="hidden md:inline text-outline-variant font-body-sm">•</span>
            <span className="font-body-sm text-body-sm md:font-headline-sm md:text-headline-sm text-on-surface tracking-wide truncate">
              <span className={`hidden md:inline ${h.texto}`}>{evento.tienda} — </span>
              {cuando || nombreEvento(evento)}
              {otras > 0 && <span className="text-outline"> (+{otras} más)</span>}
            </span>
          </div>
        </div>
        <Link
          to={`/eventos/${evento.id}`}
          className="group shrink-0 px-2.5 py-1.5 sm:px-4 sm:py-2 bg-secondary-container hover:bg-secondary text-on-secondary-container hover:text-on-secondary font-label-sm text-label-sm sm:font-label-md sm:text-label-md uppercase tracking-wider flex items-center gap-2 transition-all duration-300"
        >
          <span>Ver evento</span>
          <Icono nombre="arrow_forward" className="text-[16px] group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </section>
  )
}
