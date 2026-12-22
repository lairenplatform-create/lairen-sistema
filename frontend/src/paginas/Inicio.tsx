// Inicio (F3): destacados, mi próximo evento, en vivo, próximos eventos, posiciones de las ligas y tiendas.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useEventos, useEventosEnCurso, useLigasAbiertas, useMiMesa, useMisInscripciones, useTiendasActivas, useTiendasSeguidas, useVivo } from '../api/consultas'
import type { Evento, LadoMesa, MiMesa, TablaLiga } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { Destacados } from '../componentes/Destacados'
import { RelojRonda } from '../componentes/evento/RelojRonda'
import { FilaEvento } from '../componentes/FilaEvento'
import { TextoFecha } from '../componentes/TarjetaLiga'
import { useTitulo } from '../layout/useTitulo'
import { nombreRonda } from '../torneo/evento'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { FiltroZona } from '../ui/filtros'
import { momentoArgentina } from '../ui/formato'
import { LogoTienda } from '../ui/LogoTienda'
import { lugarDe, urlLogo } from '../ui/tiendas'

const PROXIMOS_A_LA_VISTA = 6
const PUESTOS_A_LA_VISTA = 8
const TIENDAS_A_LA_VISTA = 6
const GRILLA = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-3'

export function Inicio() {
  useTitulo(undefined)
  return (
    <div className="flex flex-col w-full">
      <Destacados />
      <MiEvento />
      <EnVivo />
      <Proximos />
      <Posiciones />
      <Tiendas />
    </div>
  )
}

function Bloque({ titulo, verTodos, oscuro = false, enVivo = false, children }: {
  titulo: string
  enVivo?: boolean
  verTodos?: { to: string; texto: string }
  oscuro?: boolean
  children: ReactNode
}) {
  return (
    <section aria-label={titulo} className={`w-full py-space-xl ${oscuro ? 'bg-surface-container-lowest' : ''}`}>
      <div className="contenedor flex flex-col gap-space-md">
        <div className="flex items-baseline justify-between gap-space-sm">
          <h2 className="flex items-center gap-3 font-headline-md text-headline-md text-on-surface">
            {enVivo && <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-primary shadow-brasa animate-pulse" />}
            {titulo}
          </h2>
          {verTodos && <Link to={verTodos.to} className="font-body-md text-body-md text-primary hover:text-primary-fixed underline whitespace-nowrap">{verTodos.texto}</Link>}
        </div>
        {children}
      </div>
    </section>
  )
}

/** El evento en curso o el próximo en el que estoy anotado; sin ninguno, invita a buscar uno. */
function MiEvento() {
  const sesion = useSesion()
  const mias = useMisInscripciones({ enabled: sesion?.rol === 'JUGADOR' }).data ?? []
  const orden = (e: Evento) => (e.estado === 'EN_CURSO' ? '' : e.inicio ?? '9999')
  const mia = mias.filter((m) => m.evento.estado !== 'TERMINADA')
    .sort((a, b) => orden(a.evento).localeCompare(orden(b.evento)))[0]
  const m = mia?.evento.inicio ? momentoArgentina(mia.evento.inicio) : null
  const mesa = useMiMesa({ enabled: mia?.evento.estado === 'EN_CURSO' }).data
  if (mesa?.rival && mesa.enJuego) return <Jugando mesa={mesa} rival={mesa.rival} evento={mia.evento.nombre} />

  return (
    <section aria-label="Mi evento" className="contenedor py-space-xl">
      <div className="flex flex-wrap items-center justify-between gap-space-lg px-space-md py-space-lg md:p-space-xl bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-60%">
        <div className="flex flex-col gap-2 min-w-0">
          <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">
            {mia ? mia.evento.nombre : 'No estás en ningún evento'}
          </h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl">
            {mia
              ? [mia.evento.tienda, mia.evento.estado === 'EN_CURSO' ? 'se juega ahora' : m && `${m.dia} ${m.evento} · ${m.hora} hs`,
                mia.lugarEspera !== null && `estás ${mia.lugarEspera}° en la lista de espera`].filter(Boolean).join(' · ')
              : `Buscá una fecha cerca tuyo y anotate.${sesion ? '' : ' Si ya te anotaste, entrá a tu cuenta para verla.'}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {mia
            ? <Link to={mia.evento.estado === 'EN_CURSO' ? '/mesa' : `/eventos/${mia.evento.id}`} className={BOTON_PRINCIPAL}>{mia.evento.estado === 'EN_CURSO' ? 'Ir a mi mesa' : 'Ver mi evento'}</Link>
            : <Link to="/eventos" className={BOTON_PRINCIPAL}>Ver eventos</Link>}
          {!sesion && <Link to="/entrar" className={BOTON_SECUNDARIO}>Entrar</Link>}
        </div>
      </div>
    </section>
  )
}

/** Estoy en plena partida: mi mesa, contra quién y las vidas. */
function Jugando({ mesa, rival, evento }: { mesa: MiMesa; rival: LadoMesa; evento: string }) {
  const lado = (l: LadoMesa, mio: boolean) => (
    <span className={`min-w-0 flex-1 ${mio ? '' : 'text-right'}`}>
      <span className="block truncate text-[15px] font-semibold">{mio ? 'Vos' : l.nombre}</span>
      <span className={`block font-headline-lg text-[56px] leading-none font-semibold lining-nums ${mio ? 'text-primary' : 'text-[#eadfca]'}`}>{l.vidas}</span>
    </span>
  )
  return (
    <section aria-label="Mi evento" className="contenedor py-space-xl">
      <div className="flex flex-col gap-5 p-space-md md:p-space-xl bg-gradient-to-br from-secondary-container to-surface-container-low to-70%">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="flex items-center gap-2.5 font-semibold text-primary"><span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />Estás jugando</span>
            <h1 className="font-headline-lg text-[44px] md:text-[56px] leading-[1.1] font-semibold text-on-surface">{mesa.mesa ? `Mesa ${mesa.mesa}` : nombreRonda(mesa.etiqueta)}</h1>
            <p className="font-body-lg text-body-lg">Jugás contra <strong>{rival.nombre}</strong></p>
            <p className="text-on-surface-variant">{evento}. {nombreRonda(mesa.etiqueta)}</p>
          </div>
          <RelojRonda reloj={mesa.reloj} derecha />
        </div>
        <div className="flex items-center gap-4 px-5 py-4 bg-surface-container-lowest">
          {lado(mesa.yo, true)}
          <span className="text-center font-body-sm text-body-sm text-on-surface-variant">Vidas<span className="block">{mesa.paraGanar === 1 ? 'Se juega a 1' : 'Al mejor de 3'}</span></span>
          {lado(rival, false)}
        </div>
        <Link to="/mesa" className={BOTON_PRINCIPAL}>Panel de partida</Link>
      </div>
    </section>
  )
}

/** Los eventos que se están jugando, con las vidas de una mesa; sin ninguno no ocupa lugar. */
function EnVivo() {
  const { primero } = useTiendasSeguidas()
  const eventos = primero(useEventosEnCurso().data ?? [], (e) => e.tiendaId)
  if (!eventos.length) return null
  return (
    <Bloque titulo="En vivo" oscuro enVivo verTodos={{ to: '/en-vivo', texto: 'Ver en vivo' }}>
      <ul className={GRILLA}>{eventos.map((e) => <li key={e.id}><TarjetaEnVivo evento={e} /></li>)}</ul>
    </Bloque>
  )
}

function TarjetaEnVivo({ evento: e }: { evento: Evento }) {
  const tienda = useTiendasActivas().data?.find((t) => t.id === e.tiendaId)
  const vivo = useVivo(e.id).data
  const mesa = vivo?.mesas.find((m) => m.enJuego && m.b)
  return (
    <Link to={`/eventos/${e.id}`} className={`h-full flex flex-col gap-3 p-4 md:p-5 transition-colors ${filaClara(false)}`}>
      <span className="flex items-center gap-3">
        <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-11 w-11" />
        <span className="flex-1 min-w-0">
          <span className="block font-headline-sm text-headline-sm text-on-surface">{e.nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{[e.tienda, tienda?.provincia].filter(Boolean).join(', ')}</span>
        </span>
        {vivo?.etiqueta && <span className="font-body-sm text-body-sm font-semibold text-primary whitespace-nowrap">{nombreRonda(vivo.etiqueta)}</span>}
      </span>
      {mesa?.b && (
        <span className="flex items-center justify-between gap-3 px-4 py-3 bg-surface-container-lowest font-body-sm text-body-sm text-on-surface">
          <span className="flex-1 truncate">{mesa.a.nombre}</span>
          <span className="font-headline-md text-[28px] leading-8 lining-nums datos">{mesa.a.vidas} – {mesa.b.vidas}</span>
          <span className="flex-1 truncate text-right">{mesa.b.nombre}</span>
        </span>
      )}
    </Link>
  )
}

function Proximos() {
  const eventos = useEventos({ estado: 'PROXIMA' })
  const { data: tiendas = [] } = useTiendasActivas()
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const mias = useMisInscripciones({ enabled: esJugador }).data ?? []
  const { primero } = useTiendasSeguidas()
  const [zona, setZona] = useState('')
  const tiendaDe = (e: Evento) => tiendas.find((t) => t.id === e.tiendaId)
  const proximos = primero([...(eventos.data ?? [])].reverse(), (e) => e.tiendaId) // los de las tiendas que sigo y después el más próximo
    .filter((e) => !zona || tiendaDe(e)?.provincia === zona).slice(0, PROXIMOS_A_LA_VISTA)
  return (
    <Bloque titulo="Próximos eventos" verTodos={{ to: '/eventos', texto: 'Ver todos' }}>
      <FiltroZona zona={zona} elegir={setZona} />
      {eventos.isPending ? <Cargando texto="Cargando los eventos…" />
        : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
          : proximos.length === 0 ? <Vacio titulo={zona ? `No hay eventos próximos en ${zona}` : 'Todavía no hay eventos publicados'} />
            : (
              <ul className="flex flex-col gap-1">
                {proximos.map((e) => (
                  <li key={e.id}>
                    <FilaEvento evento={e} mia={mias.find((m) => m.evento.id === e.id)} donde={[e.tienda, tiendaDe(e)?.provincia].filter(Boolean).join(', ')} />
                  </li>
                ))}
              </ul>
            )}
    </Bloque>
  )
}

/** Las ligas en juego: se elige una y se ven sus primeros puestos. Sin ligas no ocupa lugar. */
function Posiciones() {
  const { primero } = useTiendasSeguidas()
  const ligas = primero(useLigasAbiertas().data ?? [], (t) => t.liga.tiendaId)
  const { data: tiendas = [] } = useTiendasActivas()
  const [zona, setZona] = useState('')
  const [elegida, setElegida] = useState<number>()
  if (!ligas.length) return null
  const tiendaDe = (t: TablaLiga) => tiendas.find((x) => x.id === t.liga.tiendaId)
  const lista = ligas.filter((t) => !zona || tiendaDe(t)?.provincia === zona)
  const actual = lista.find((t) => t.liga.id === elegida) ?? lista[0]
  return (
    <Bloque titulo="Posiciones de las ligas" oscuro verTodos={{ to: '/ligas', texto: 'Ver ligas' }}>
      <FiltroZona zona={zona} elegir={setZona} />
      {!actual ? <Vacio titulo={`No hay ligas en ${zona}`} /> : (
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,460px)_1fr] items-start gap-2 lg:gap-4">
          <ul aria-label="Ligas" className="flex flex-col gap-1">
            {lista.map((t) => {
              const tienda = tiendaDe(t)
              return (
                <li key={t.liga.id}>
                  <button type="button" aria-pressed={t === actual} onClick={() => setElegida(t.liga.id)}
                    className={`w-full flex items-center gap-3 p-3 text-left transition-colors ${t === actual ? 'bg-secondary-container' : filaClara(false)}`}>
                    <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-11 w-11" />
                    <span className="min-w-0">
                      <span className="block text-[15px] font-semibold text-on-surface">{t.liga.nombre}</span>
                      <span className="block font-body-sm text-body-sm text-on-surface-variant">{[t.liga.tienda, tienda?.provincia].filter(Boolean).join(', ')}</span>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
          <TablaCorta tabla={actual} />
        </div>
      )}
    </Bloque>
  )
}

function TablaCorta({ tabla: { liga, filas } }: { tabla: TablaLiga }) {
  return (
    <div className="flex flex-col gap-4 p-4 md:p-7 bg-surface-container-low">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="font-headline-sm text-[26px] leading-8 font-semibold text-on-surface">{liga.nombre}</h3>
        <TextoFecha liga={liga} />
      </div>
      {filas.length === 0 ? <p className="text-on-surface-variant">Cuando termine la primera fecha, la tabla aparece acá.</p> : (
        <table aria-label={`Posiciones de ${liga.nombre}`} className="w-full text-[15px]">
          <thead className="font-body-sm text-body-sm text-outline">
            <tr><th className="w-14"><span className="sr-only">Puesto</span></th><th className="pb-2 text-left font-normal">Jugador</th>
              <th className="pb-2 text-right font-normal">Fechas</th><th className="pb-2 pr-2 text-right font-normal">Puntos</th></tr>
          </thead>
          <tbody>
            {filas.slice(0, PUESTOS_A_LA_VISTA).map((f) => (
              <tr key={f.jugadorId} className="border-t border-surface-container-highest">
                <td className={`w-14 h-11 pl-2 font-semibold ${f.posicion === 1 ? 'text-primary' : 'text-outline'}`}>{f.posicion}</td>
                <td className="font-semibold"><Link to={`/jugadores/${f.jugadorId}`} className="hover:underline">{f.nombre}</Link></td>
                <td className="text-right text-on-surface-variant">{f.eventosJugados}</td>
                <td className="pr-2 text-right font-bold">{f.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Link to={`/ligas/${liga.id}`} className={`${BOTON_SECUNDARIO} md:self-start`}>Ver la tabla completa</Link>
    </div>
  )
}

function Tiendas() {
  const { primero } = useTiendasSeguidas()
  const tiendas = useTiendasActivas()
  return (
    <Bloque titulo="Tiendas" verTodos={{ to: '/tiendas', texto: 'Ver todas' }}>
      {tiendas.isPending ? <Cargando /> : tiendas.isError ? (
        <MensajeError error={tiendas.error} reintentar={() => void tiendas.refetch()} />
      ) : (
        <ul className={GRILLA}>
          {primero(tiendas.data, (t) => t.id).slice(0, TIENDAS_A_LA_VISTA).map((t) => (
            <li key={t.id}>
              <Link to={`/tiendas/${t.id}`} className={`h-full flex items-center gap-4 p-4 md:p-5 transition-colors ${filaClara(false)}`}>
                <LogoTienda regla={t.regla} subido={urlLogo(t)} className="h-14 w-14" />
                <span className="min-w-0 font-body-sm text-body-sm text-on-surface-variant">
                  <span className="block font-title-md text-title-md text-on-surface">{t.nombre}</span>
                  <span className="block">{lugarDe(t)}</span>
                  {t.diaJuego && <span className="block">Juega: {t.diaJuego}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <p className="font-body-md text-body-md text-on-surface-variant">¿Tenés una tienda? Registrala y un admin la revisa antes de publicarla.</p>
        <Link to="/tiendas/registrar" className={BOTON_SECUNDARIO}>Registrar mi tienda</Link>
      </div>
    </Bloque>
  )
}
