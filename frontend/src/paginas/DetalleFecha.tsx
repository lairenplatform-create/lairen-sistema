// Detalle de una fecha (/fechas/:id): cabecera con la tienda (su color y su logo) y el standing y las mesas
// de VistaFecha, los mismos de En vivo. No tiene export propio en Stitch: sale de torneo_en_vivo.

import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useFecha, useTiendas } from '../api/consultas'
import type { FechaDetalle } from '../api/tipos'
import { Inscripcion } from '../componentes/fecha/Inscripcion'
import { PremiosFecha } from '../componentes/fecha/PremiosFecha'
import { VistaFecha } from '../componentes/fecha/VistaFecha'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { EstadoFecha } from '../ui/EstadoFecha'
import { diaCorto, momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { heraldica } from '../ui/tiendas'
import { NoEncontrada } from './Errores'

export function DetalleFecha() {
  const id = useIdParam('fechaId')
  const detalle = useFecha(id)
  const f = detalle.data?.fecha
  useTitulo(f ? `${f.tienda}, semana ${f.semana}` : 'Fecha')

  if (id === undefined || (detalle.error instanceof ApiError && detalle.error.status === 404)) return <NoEncontrada />
  if (detalle.isPending) return <Cargando texto="Cargando la fecha…" />
  if (detalle.isError || !detalle.data) {
    return (
      <section className="contenedor py-space-xl">
        <MensajeError error={detalle.error} reintentar={() => void detalle.refetch()} />
      </section>
    )
  }

  return (
    <div className="contenedor py-space-lg flex flex-col gap-space-lg">
      <Link to="/fechas" className="self-start flex items-center gap-1 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
        <Icono nombre="arrow_back" className="text-[18px]" /> Todas las fechas
      </Link>
      <Cabecera detalle={detalle.data} />
      {detalle.data.fecha.estado === 'NO_JUGADA' ? (
        <Vacio titulo="Esta fecha no se jugó">
          Vale 0 puntos para todos en la tabla general. En la tabla de {detalle.data.fecha.tienda} no cuenta.
        </Vacio>
      ) : (
        <>
          {detalle.data.fecha.estado === 'PROXIMA' && detalle.data.fecha.cupo !== null && <Inscripcion fecha={detalle.data.fecha} />}
          {/* antes de que haya standing, los premios van en su tarjeta; después, al lado de cada puesto */}
          {detalle.data.standing.length === 0 && <PremiosFecha premios={detalle.data.premios} />}
          <VistaFecha detalle={detalle.data} />
        </>
      )}
    </div>
  )
}

function Cabecera({ detalle }: { detalle: FechaDetalle }) {
  const { fecha } = detalle
  const { data: tiendas } = useTiendas()
  const regla = tiendas?.find((t) => t.id === fecha.tiendaId)?.regla
  const h = heraldica(regla)
  const momento = fecha.inicio ? momentoArgentina(fecha.inicio) : null
  const ganador = fecha.estado === 'TERMINADA' ? detalle.standing[0] : undefined

  return (
    <header className={`relative overflow-hidden bg-gradient-to-br ${h.degrade} p-space-md md:p-space-lg flex flex-col md:flex-row md:items-center gap-space-md`}>
      <div className={`absolute -left-10 -top-10 w-56 h-56 rounded-full blur-3xl pointer-events-none ${h.resplandor}`} />
      <LogoTienda regla={regla} className="relative h-20 w-20 md:h-24 md:w-24 drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]" />

      <div className="relative flex-1 flex flex-col gap-space-xs min-w-0">
        <div className="flex flex-wrap items-center gap-space-sm">
          <span className="px-2 py-0.5 bg-surface-container-lowest font-label-sm text-label-sm uppercase tracking-widest text-secondary-fixed">
            Semana {fecha.semana}
          </span>
          <EstadoFecha estado={fecha.estado} />
        </div>
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">
          Fecha de <Link to={`/tiendas/${fecha.tiendaId}`} className={`hover:underline ${h.texto}`}>{fecha.tienda}</Link>
        </h1>
        <span className="font-body-md text-body-md text-on-surface-variant">
          {momento ? `${momento.dia} ${momento.fecha} · ${momento.hora} hs` : diaCorto(fecha.dia)}
          {fecha.estado !== 'NO_JUGADA' && fecha.estado !== 'PROXIMA' && (
            <span className="text-outline"> · Resultados {fecha.provisoria ? 'provisorios' : 'definitivos'}</span>
          )}
        </span>
      </div>

      <div className="relative flex flex-col gap-space-xs md:items-end shrink-0">
        {ganador && (
          <Link to={`/jugadores/${ganador.jugador.id}`}
            className="flex items-center gap-2 bg-surface-container-lowest px-3 py-2 hover:bg-surface-container transition-colors">
            <Icono nombre="emoji_events" relleno className="text-secondary" />
            <span className="flex flex-col">
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Ganador</span>
              <span className="font-title-md text-title-md text-on-surface">{ganador.jugador.nombre}</span>
            </span>
          </Link>
        )}
        {fecha.estado === 'EN_CURSO' && (
          <Link to="/en-vivo" className="flex items-center gap-2 px-4 py-2 bg-primary-container hover:bg-inverse-primary text-on-primary font-label-md text-label-md uppercase tracking-wider shadow-brasa-fuerte transition-colors">
            Ver en vivo <Icono nombre="bolt" className="text-[16px]" />
          </Link>
        )}
      </div>
    </header>
  )
}
