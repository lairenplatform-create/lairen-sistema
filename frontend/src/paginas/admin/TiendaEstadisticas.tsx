// Panel de una tienda → Estadísticas: asistencia por evento (con los que vinieron por primera vez),
// promedios y los jugadores que más eventos jugaron en la tienda.

import { Link } from 'react-router'
import { useEstadisticasMiTienda } from '../../api/consultas'
import type { EstadisticasTienda } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { diaCorto, inicial } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { CabeceraAdmin, Tarjeta } from './piezas'

export function TiendaEstadisticas() {
  const tienda = useSesion()?.tienda
  useTitulo(`${tienda?.nombre ?? 'Tienda'} · Estadísticas`)
  const consulta = useEstadisticasMiTienda()

  return (
    <div className="flex flex-col gap-space-lg max-w-5xl">
      <CabeceraAdmin titulo="Estadísticas"
        descripcion="Cuántos jugadores vienen a tus eventos. Se cuentan personas: si alguien jugó con dos cuentas que el admin unió, cuenta una vez." />
      {consulta.isPending ? (
        <Cargando texto="Calculando…" />
      ) : consulta.isError || !consulta.data ? (
        <MensajeError error={consulta.error} reintentar={() => void consulta.refetch()} />
      ) : consulta.data.eventosJugados === 0 ? (
        <Vacio titulo="Todavía no hay eventos jugados">Cuando termine el primer evento de tu tienda, las estadísticas aparecen acá.</Vacio>
      ) : (
        <Contenido e={consulta.data} />
      )}
    </div>
  )
}

function Contenido({ e }: { e: EstadisticasTienda }) {
  return (
    <>
      <section aria-label="Resumen" className="grid grid-cols-2 lg:grid-cols-4 gap-space-sm md:gap-space-md">
        <Metrica icono="event_available" titulo="Eventos jugados" valor={e.eventosJugados}
          pie={e.eventosNoJugados ? `${e.eventosNoJugados} no jugado${e.eventosNoJugados === 1 ? '' : 's'}` : 'Ninguno sin jugar'} />
        <Metrica icono="groups" titulo="Jugadores distintos" valor={e.jugadoresDistintos} pie="Vinieron al menos una vez" />
        <Metrica icono="avg_pace" titulo="Promedio por evento" valor={e.asistenciaPromedio.toLocaleString('es-AR')} pie="Jugadores" />
        <Metrica icono="trending_up" titulo="Récord" valor={e.asistenciaMaxima} pie="Jugadores en un evento" />
      </section>

      <Tarjeta titulo="Asistencia por evento" icono="bar_chart" subtitulo="Del más viejo al más nuevo">
        <ol aria-label="Asistencia" className="flex flex-col gap-2">
          {e.asistencia.map((a) => {
            const ancho = (n: number) => `${e.asistenciaMaxima ? (n * 100) / e.asistenciaMaxima : 0}%`
            return (
              <li key={a.eventoId} className="grid grid-cols-[5.5rem_1fr_auto] items-center gap-space-sm">
                <Link to={`/eventos/${a.eventoId}`} className="font-body-sm text-body-sm text-on-surface-variant hover:text-primary hover:underline">
                  Sem. {a.semana}<span className="block text-outline">{diaCorto(a.dia)}</span>
                </Link>
                <span className="h-6 bg-surface-container flex" aria-hidden="true">
                  <span className="h-full bg-primary-container" style={{ width: ancho(a.jugadores - a.nuevos) }} />
                  <span className="h-full bg-secondary" style={{ width: ancho(a.nuevos) }} />
                </span>
                <span className="font-body-sm text-body-sm text-on-surface w-28 text-right">
                  {a.jugadores} jugadores{a.nuevos > 0 && <span className="block text-secondary">{a.nuevos} nuevo{a.nuevos === 1 ? '' : 's'}</span>}
                </span>
              </li>
            )
          })}
        </ol>
        <p className="flex flex-wrap gap-space-md font-label-sm text-label-sm uppercase tracking-widest text-outline">
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-primary-container" /> Ya habían venido</span>
          <span className="flex items-center gap-1.5"><span className="w-3 h-3 bg-secondary" /> Primera vez en la tienda</span>
        </p>
      </Tarjeta>

      <Tarjeta titulo="Los que más vienen" icono="military_tech" subtitulo="Eventos jugados en la tienda">
        <ol aria-label="Habituales" className="flex flex-col divide-y divide-surface-container">
          {e.habituales.map((h, n) => (
            <li key={h.jugador.id} className="flex items-center gap-3 py-2">
              <span className="w-6 text-right font-label-sm text-label-sm text-outline">{n + 1}</span>
              <span className="w-8 h-8 shrink-0 flex items-center justify-center bg-surface-container-high font-title-md text-title-md text-secondary">
                {inicial(h.jugador.nombre)}
              </span>
              <Link to={`/jugadores/${h.jugador.id}`} className="flex-1 min-w-0 truncate font-body-md text-body-md text-on-surface hover:text-primary hover:underline">
                {h.jugador.nombre}
              </Link>
              <span className="font-title-md text-title-md text-on-surface">{h.eventos}</span>
              <span className="w-24 font-body-sm text-body-sm text-outline">de {e.eventosJugados} evento{e.eventosJugados === 1 ? '' : 's'}</span>
            </li>
          ))}
        </ol>
      </Tarjeta>
    </>
  )
}

function Metrica({ icono, titulo, valor, pie }: { icono: string; titulo: string; valor: number | string; pie: string }) {
  return (
    <div className="bg-surface-container-low p-space-md flex flex-col gap-1">
      <span className="flex items-center justify-between font-label-sm text-label-sm uppercase tracking-widest text-outline">
        {titulo} <Icono nombre={icono} className="text-[18px] text-secondary" />
      </span>
      <span className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface datos">{valor}</span>
      <span className="font-body-sm text-body-sm text-on-surface-variant">{pie}</span>
    </div>
  )
}
