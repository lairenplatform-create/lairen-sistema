// Detalle de un evento (/eventos/:id): cuándo, dónde y formato. Antes de empezar, la inscripción y los premios;
// después, el standing y las mesas de VistaEvento, los mismos de En vivo.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useEvento, useTiendasActivas } from '../api/consultas'
import type { Evento, EventoDetalle, TiendaDetalle } from '../api/tipos'
import { Inscripcion } from '../componentes/evento/Inscripcion'
import { PremiosEvento } from '../componentes/evento/PremiosEvento'
import { VistaEvento } from '../componentes/evento/VistaEvento'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { comoSeJuega, TIPOS_EVENTO } from '../torneo/evento'
import { BOTON_CHICO, BOTON_PRINCIPAL } from '../ui/clases'
import { Cargando, MensajeError } from '../ui/Estados'
import { EstadoEvento } from '../ui/EstadoEvento'
import { diaCorto, momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { linkCalendario, linkGoogleMaps } from '../ui/mapas'
import { lugarDe, urlLogo } from '../ui/tiendas'
import { Volver } from '../ui/Volver'
import { NoEncontrada } from './Errores'

export function DetalleEvento() {
  const id = useIdParam('eventoId')
  const detalle = useEvento(id)
  const f = detalle.data?.evento
  useTitulo(f ? f.nombre : 'Evento')

  if (id === undefined || (detalle.error instanceof ApiError && detalle.error.status === 404)) return <NoEncontrada />
  if (detalle.isPending) return <Cargando texto="Cargando el evento…" />
  if (detalle.isError || !detalle.data) {
    return (
      <section className="contenedor py-space-xl">
        <MensajeError error={detalle.error} reintentar={() => void detalle.refetch()} />
      </section>
    )
  }

  const { evento, premios, standing } = detalle.data
  // antes de que haya standing, los premios van en su tarjeta; después, al lado de cada puesto
  // (menos los sorteos del juez que todavía no se dieron, B12)
  const aparte = <PremiosEvento premios={standing.length === 0 ? premios : premios.filter((p) => p.desde === null && p.jugador === null)} />
  return (
    <div className="contenedor py-space-xl flex flex-col gap-space-xl">
      <Cabecera detalle={detalle.data} />
      {evento.estado === 'PROXIMA' && evento.cupo !== null
        ? <Inscripcion evento={evento}>{aparte}</Inscripcion>
        : <>{aparte}<VistaEvento detalle={detalle.data} /></>}
    </div>
  )
}

function Cabecera({ detalle: { evento: e, standing } }: { detalle: EventoDetalle }) {
  const tienda = useTiendasActivas().data?.find((t) => t.id === e.tiendaId)
  const ganador = e.estado === 'TERMINADA' ? standing[0] : undefined

  return (
    <header className="flex flex-col gap-space-lg">
      <Volver to="/eventos">Todos los eventos</Volver>
      <div className="flex flex-wrap items-center gap-4 md:gap-5.5">
        <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-16 w-16 md:h-22 md:w-22" />
        <div className="flex-1 min-w-0">
          <EstadoEvento estado={e.estado} />
          <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-balance text-on-surface">{e.nombre}</h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant">
            <Link to={`/tiendas/${e.tiendaId}`} className="text-primary underline hover:text-primary-fixed">{e.tienda}</Link>
            {tienda?.provincia && `, ${tienda.provincia}`}
            {e.estado !== 'PROXIMA' && <span className="text-outline"> · Resultados {e.provisoria ? 'provisorios' : 'definitivos'}</span>}
          </p>
        </div>
        {ganador && (
          <Link to={`/jugadores/${ganador.jugador.id}`} className="flex items-center gap-3 px-5 py-3 bg-gradient-to-br from-dorado-oscuro to-surface-container-low hover:brightness-125">
            <Icono nombre="emoji_events" relleno className="text-primary text-[26px]" />
            <span className="flex flex-col">
              <span className="font-body-sm text-body-sm text-on-surface-variant">Ganador</span>
              <span className="font-headline-sm text-headline-sm font-semibold text-on-surface">{ganador.jugador.nombre}</span>
            </span>
          </Link>
        )}
        {e.estado === 'EN_CURSO' && <Link to="/en-vivo" className={BOTON_PRINCIPAL}>Ver en vivo</Link>}
      </div>
      <Datos evento={e} tienda={tienda} />
    </header>
  )
}

function Datos({ evento: e, tienda }: { evento: Evento; tienda: TiendaDetalle | undefined }) {
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  const proximo = e.estado === 'PROXIMA'
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
      <Dato etiqueta="Cuándo" titulo={m ? m.hora : 'Sin hora'} texto={m?.largo ?? (diaCorto(e.dia) || 'Sin día')}
        sello={m ? <>{m.semana}<span className="font-headline-md text-[28px] leading-7 lining-nums">{m.numero}</span>{m.mes}</> : <Icono nombre="event" />}>
        {proximo && e.inicio && <a href={linkCalendario(e.nombre, e.inicio, tienda?.direccion ?? e.tienda)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Agregar al calendario</a>}
      </Dato>
      <Dato etiqueta="Dónde" titulo={tienda?.direccion?.split(',')[0] ?? e.tienda} texto={[e.tienda, lugarDe(tienda)].filter(Boolean).join(', ')}
        sello={<Icono nombre="location_on" className="text-[26px]" />}>
        {proximo && tienda?.direccion && <a href={linkGoogleMaps(tienda.direccion)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Ver en Google Maps</a>}
      </Dato>
      <Dato etiqueta="Formato" titulo={e.formato ?? TIPOS_EVENTO[e.tipo]} sello={<Icono nombre="playing_cards" className="text-[26px]" />}
        texto={[e.formato && TIPOS_EVENTO[e.tipo], comoSeJuega({ ...e, formato: null }), e.topCut ? `Top ${e.topCut}` : 'Sin top'].filter(Boolean).join(' · ')} />
    </div>
  )
}

function Dato({ etiqueta, titulo, texto, sello, children }: { etiqueta: string; titulo: string; texto: string; sello: ReactNode; children?: ReactNode }) {
  return (
    <section aria-label={etiqueta} className="flex gap-4 p-4 md:p-5.5 bg-surface-container-low">
      <span aria-hidden="true" className="flex-none w-15 h-17 flex flex-col items-center justify-center bg-dorado-oscuro text-primary text-xs leading-[15px]">{sello}</span>
      <div className="min-w-0 flex flex-col items-start">
        <span className="font-headline-sm text-2xl leading-7 font-semibold text-on-surface lining-nums">{titulo}</span>
        <span className="font-body-md text-body-md text-on-surface-variant">{texto}</span>
        {children && <span className="pt-3">{children}</span>}
      </div>
    </section>
  )
}
