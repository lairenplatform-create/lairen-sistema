// Detalle de un evento (/eventos/:id): cabecera con la tienda (su color y su logo) y el standing y las mesas
// de VistaEvento, los mismos de En vivo. No tiene export propio en Stitch: sale de torneo_en_vivo.

import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useEvento, useTiendas } from '../api/consultas'
import type { EventoDetalle } from '../api/tipos'
import { Inscripcion } from '../componentes/evento/Inscripcion'
import { PremiosEvento } from '../componentes/evento/PremiosEvento'
import { VistaEvento } from '../componentes/evento/VistaEvento'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { EstadoEvento } from '../ui/EstadoEvento'
import { diaCorto, momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { heraldica } from '../ui/tiendas'
import { NoEncontrada } from './Errores'
import { comoSeJuega, etiqueta, TIPOS_EVENTO } from '../torneo/evento'

export function DetalleEvento() {
  const id = useIdParam('eventoId')
  const detalle = useEvento(id)
  const f = detalle.data?.evento
  useTitulo(f ? etiqueta(f) : 'Evento')

  if (id === undefined || (detalle.error instanceof ApiError && detalle.error.status === 404)) return <NoEncontrada />
  if (detalle.isPending) return <Cargando texto="Cargando el evento…" />
  if (detalle.isError || !detalle.data) {
    return (
      <section className="contenedor py-space-xl">
        <MensajeError error={detalle.error} reintentar={() => void detalle.refetch()} />
      </section>
    )
  }

  return (
    <div className="contenedor py-space-lg flex flex-col gap-space-lg">
      <Link to="/eventos" className="self-start flex items-center gap-1 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
        <Icono nombre="arrow_back" className="text-[18px]" /> Todos los eventos
      </Link>
      <Cabecera detalle={detalle.data} />
      {detalle.data.evento.estado === 'NO_JUGADA' ? (
        <Vacio titulo="Este evento no se jugó">
          Vale 0 puntos para todos en la tabla general. En la tabla de {detalle.data.evento.tienda} no cuenta.
        </Vacio>
      ) : (
        <>
          {detalle.data.evento.estado === 'PROXIMA' && detalle.data.evento.cupo !== null && <Inscripcion evento={detalle.data.evento} />}
          {/* antes de que haya standing, los premios van en su tarjeta; después, al lado de cada puesto
              (menos los sorteos del juez que todavía no se dieron, B12) */}
          <PremiosEvento premios={detalle.data.standing.length === 0 ? detalle.data.premios
            : detalle.data.premios.filter((p) => p.desde === null && p.jugador === null)} />
          <VistaEvento detalle={detalle.data} />
        </>
      )}
    </div>
  )
}

function Cabecera({ detalle }: { detalle: EventoDetalle }) {
  const { evento } = detalle
  const { data: tiendas } = useTiendas()
  const regla = tiendas?.find((t) => t.id === evento.tiendaId)?.regla
  const h = heraldica(regla)
  const momento = evento.inicio ? momentoArgentina(evento.inicio) : null
  const ganador = evento.estado === 'TERMINADA' ? detalle.standing[0] : undefined

  return (
    <header className={`relative overflow-hidden bg-gradient-to-br ${h.degrade} p-space-md md:p-space-lg flex flex-col md:flex-row md:items-center gap-space-md`}>
      <div className={`absolute -left-10 -top-10 w-56 h-56 rounded-full blur-3xl pointer-events-none ${h.resplandor}`} />
      <LogoTienda regla={regla} className="relative h-20 w-20 md:h-24 md:w-24 drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]" />

      <div className="relative flex-1 flex flex-col gap-space-xs min-w-0">
        <div className="flex flex-wrap items-center gap-space-sm">
          <span className="px-2 py-0.5 bg-surface-container-lowest font-label-sm text-label-sm uppercase tracking-widest text-secondary-fixed">
            {evento.nombre ? `${TIPOS_EVENTO[evento.tipo]} · ${evento.nombre}` : `Semana ${evento.semana}`}
          </span>
          <EstadoEvento estado={evento.estado} />
        </div>
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">
          Evento de <Link to={`/tiendas/${evento.tiendaId}`} className={`hover:underline ${h.texto}`}>{evento.tienda}</Link>
        </h1>
        <span className="font-body-md text-body-md text-on-surface-variant">
          {momento ? `${momento.dia} ${momento.evento} · ${momento.hora} hs` : diaCorto(evento.dia)}
          {evento.estado !== 'NO_JUGADA' && <> · {comoSeJuega(evento)}</>}
          {evento.estado !== 'NO_JUGADA' && evento.estado !== 'PROXIMA' && (
            <span className="text-outline"> · Resultados {evento.provisoria ? 'provisorios' : 'definitivos'}</span>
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
        {evento.estado === 'EN_CURSO' && (
          <Link to="/en-vivo" className="flex items-center gap-2 px-4 py-2 bg-primary-container hover:bg-inverse-primary text-on-primary font-label-md text-label-md uppercase tracking-wider shadow-brasa-fuerte transition-colors">
            Ver en vivo <Icono nombre="bolt" className="text-[16px]" />
          </Link>
        )}
      </div>
    </header>
  )
}
