// Detalle de un evento (/eventos/:id): cuándo, dónde y formato. Antes de empezar, la inscripción y los premios;
// después, el reloj de la ronda y el standing y las mesas de VistaEvento.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useEvento, useSeguirTienda, useTiendasActivas, useTiendasSeguidas, useVivo } from '../api/consultas'
import type { Evento, EventoDetalle, TiendaDetalle } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { Inscripcion } from '../componentes/evento/Inscripcion'
import { RelojRonda } from '../componentes/evento/RelojRonda'
import { PremiosEvento } from '../componentes/evento/PremiosEvento'
import { VistaEvento } from '../componentes/evento/VistaEvento'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { comoSeJuega, tipoDe } from '../torneo/evento'
import { BOTON_CHICO } from '../ui/clases'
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
      <section className="contenedor pt-5 pb-8 md:py-space-xl">
        <MensajeError error={detalle.error} reintentar={() => void detalle.refetch()} />
      </section>
    )
  }

  const { evento, premios, standing } = detalle.data
  // hasta que termina, los premios van en su tarjeta; después, al lado de cada puesto
  // (menos los sorteos del juez que todavía no se dieron, B12)
  const aparte = <PremiosEvento premios={evento.estado !== 'TERMINADA' || standing.length === 0 ? premios : premios.filter((p) => p.desde === null && p.jugador === null)} />
  return (
    <div className="contenedor pt-5 pb-8 md:py-space-xl flex flex-col gap-space-xl">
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
      <Volver to="/eventos" />
      <div className="flex flex-wrap items-center gap-4 md:gap-5.5">
        <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-16 w-16 md:h-22 md:w-22" />
        {/* en el celular ocupa el resto del renglón: el ganador o el reloj van abajo */}
        <div className="flex-1 min-w-0 max-md:basis-[calc(100%-5rem)]">
          {e.estado !== 'PROXIMA' && <EstadoEvento estado={e.estado} />}
          <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-balance text-on-surface">{e.nombre}</h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant">
            <Link to={`/tiendas/${e.tiendaId}`} className="hover:underline">{e.tienda}</Link>
            {tienda?.provincia && `, ${tienda.provincia}`}
            {tienda && !tienda.convencion && <SeguirTienda id={e.tiendaId} />}
            {e.estado !== 'PROXIMA' && <span className="text-outline"> · Resultados {e.provisoria ? 'provisorios' : 'definitivos'}</span>}
          </p>
        </div>
        {ganador && (
          <Link to={`/jugadores/${ganador.jugador.id}`} className="max-md:w-full flex items-center gap-3 px-5 py-3 bg-gradient-to-br from-dorado-oscuro to-surface-container-low hover:brightness-125">
            <Icono nombre="emoji_events" relleno className="text-primary text-[26px]" />
            <span className="flex flex-col">
              <span className="font-body-sm text-body-sm text-on-surface-variant">Ganador</span>
              <span className="font-headline-sm text-headline-sm font-semibold text-on-surface">{ganador.jugador.nombre}</span>
            </span>
          </Link>
        )}
        {e.estado === 'EN_CURSO' && <Reloj id={e.id} />}
      </div>
      <Datos evento={e} tienda={tienda} />
    </header>
  )
}

/** Solo con cuenta de jugador: las tiendas que sigo van primero en las listas. */
function SeguirTienda({ id }: { id: number }) {
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const { sigo } = useTiendasSeguidas()
  const seguir = useSeguirTienda(id)
  if (!esJugador) return null
  return (
    <button type="button" aria-pressed={sigo(id)} disabled={seguir.isPending} onClick={() => seguir.mutate(!sigo(id))}
      className="ml-4 min-h-11 text-primary underline hover:text-primary-fixed">
      {sigo(id) ? 'Dejar de seguir' : 'Seguir tienda'}
    </button>
  )
}

function Reloj({ id }: { id: number }) {
  return <div className="max-md:w-full"><RelojRonda reloj={useVivo(id).data?.reloj ?? null} derecha="md" /></div>
}

function Datos({ evento: e, tienda }: { evento: Evento; tienda: TiendaDetalle | undefined }) {
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  const proximo = e.estado === 'PROXIMA'
  const direccion = e.direccion ?? tienda?.direccion
  // jugándose, en el celular van en un renglón: lo que se busca son las mesas
  const chico = e.estado === 'EN_CURSO'
  return (
    <div className={`md:grid md:grid-cols-3 md:gap-2 ${chico ? 'flex flex-wrap gap-x-4 gap-y-1' : 'grid grid-cols-1 gap-2'}`}>
      <Dato chico={chico} etiqueta="Cuándo" titulo={m ? m.hora : 'Sin hora'} texto={m?.largo ?? (diaCorto(e.dia) || 'Sin día')}
        sello={m ? <>{m.semana}<span className="font-headline-md text-[28px] leading-7 lining-nums">{m.numero}</span>{m.mes}</> : <Icono nombre="event" />}>
        {proximo && e.inicio && <a href={linkCalendario(e.nombre, e.inicio, direccion ?? e.tienda)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Agregar al calendario</a>}
      </Dato>
      <Dato chico={chico} etiqueta="Dónde" titulo={direccion?.split(',')[0] ?? e.tienda} texto={[e.tienda, !e.direccion && lugarDe(tienda)].filter(Boolean).join(', ')}
        sello={<Icono nombre="location_on" className="text-[26px]" />}>
        {proximo && direccion && <a href={linkGoogleMaps(direccion)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Ver en Google Maps</a>}
      </Dato>
      <Dato chico={chico} etiqueta="Formato" titulo={e.formato ?? tipoDe(e)} sello={<Icono nombre="playing_cards" className="text-[26px]" />}
        texto={comoSeJuega(e)} />
    </div>
  )
}

function Dato({ chico, etiqueta, titulo, texto, sello, children }: { chico: boolean; etiqueta: string; titulo: string; texto: string; sello: ReactNode; children?: ReactNode }) {
  return (
    <section aria-label={etiqueta} className={`flex gap-4 md:p-5.5 md:bg-surface-container-low ${chico ? '' : 'p-4 bg-surface-container-low'}`}>
      <span aria-hidden="true" className={`${chico ? 'max-md:hidden' : ''} flex-none w-15 h-17 flex flex-col items-center justify-center bg-dorado-oscuro text-primary text-xs leading-[15px]`}>{sello}</span>
      <div className="min-w-0 flex flex-col items-start">
        <span className={`${chico ? 'max-md:font-body-md max-md:text-[15px] max-md:leading-[22px]' : ''} font-headline-sm text-2xl leading-7 font-semibold text-on-surface lining-nums`}>{titulo}</span>
        <span className={`${chico ? 'max-md:sr-only' : ''} font-body-md text-body-md text-on-surface-variant`}>{texto}</span>
        {children && <span className="pt-3">{children}</span>}
      </div>
    </section>
  )
}
