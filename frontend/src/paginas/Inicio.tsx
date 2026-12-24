// Inicio (F3): destacados, mis eventos, en vivo, próximos eventos, posiciones de las ligas y tiendas.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useEventosEnCurso, useMiCuenta, useMiMesa, useMisInscripciones, useProximos, useResumenGeneral, useResumenLigas, useTemporadas, useTiendasActivas, useTiendasSeguidas, useVivo } from '../api/consultas'
import type { Evento, LadoMesa, MiInscripcion, MiMesa } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { Destacados } from '../componentes/Destacados'
import { Bajarme } from '../componentes/evento/Bajarme'
import { RelojRonda } from '../componentes/evento/RelojRonda'
import { FilaEvento } from '../componentes/FilaEvento'
import { useTitulo } from '../layout/useTitulo'
import { miEstado, nombreRonda, porJugar } from '../torneo/evento'
import { textoFecha } from '../torneo/liga'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { FiltroZona } from '../ui/filtros'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { cuandoJuega, lugarDe, urlLogo } from '../ui/tiendas'

const MIS_EVENTOS_A_LA_VISTA = 3
const PROXIMOS_A_LA_VISTA = 4
const PUESTOS_A_LA_VISTA = 8
const PUESTOS_EN_CELULAR = 5
const TIENDAS_A_LA_VISTA = 6
const TIENDAS_EN_CELULAR = 3
const GRILLA = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-3'

export function Inicio() {
  useTitulo(undefined)
  return (
    <div className="flex flex-col w-full">
      <Destacados />
      <MisEventos />
      <EnVivo />
      <Proximos />
      <Posiciones />
      <Tiendas />
    </div>
  )
}

function Titulo({ enVivo = false, verTodos, children }: { enVivo?: boolean; verTodos?: { to: string; texto: string }; children: string }) {
  return (
    <div className="flex items-baseline justify-between gap-space-sm">
      <h2 className="flex items-center gap-3 font-headline-md text-[26px] leading-8 md:text-headline-md font-semibold text-on-surface">
        {enVivo && <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-primary shadow-brasa animate-pulse" />}
        {children}
      </h2>
      {verTodos && <Link to={verTodos.to} className="font-body-sm text-body-sm md:font-body-md md:text-body-md text-primary hover:text-primary-fixed underline whitespace-nowrap">{verTodos.texto}</Link>}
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
    <section aria-label={titulo} className={`w-full py-8 md:py-12 ${oscuro ? 'bg-surface-container-lowest' : ''}`}>
      <div className="contenedor flex flex-col gap-space-md">
        <Titulo enVivo={enVivo} verTodos={verTodos}>{titulo}</Titulo>
        {children}
      </div>
    </section>
  )
}

/** Mi repechaje, mi mesa si estoy jugando y los eventos en los que estoy anotado; sin ninguno, invita a buscar uno. */
function MisEventos() {
  const sesion = useSesion()
  const inscripciones = useMisInscripciones({ enabled: sesion?.rol === 'JUGADOR' })
  const mias = porJugar((inscripciones.data ?? []).map((m) => ({ ...m.evento, mia: m })))
  const enCurso = mias.find((e) => e.estado === 'EN_CURSO')
  const mesa = useMiMesa({ enabled: !!enCurso }).data
  const jugando = enCurso && mesa?.rival && mesa.enJuego ? mesa : null
  const repechaje = mias.find((e) => e.tipo === 'REPECHAJE' && e.estado === 'PROXIMA')
  const aLaVista = mias.filter((e) => e !== repechaje && !(jugando && e.id === jugando.eventoId)).slice(0, MIS_EVENTOS_A_LA_VISTA)

  return (
    <>
      {repechaje && <MiRepechaje evento={repechaje} />}
      <div className="contenedor py-8 md:py-12 flex flex-col gap-8 md:gap-12">
        {jugando && enCurso && <Jugando mesa={jugando} rival={jugando.rival!} evento={enCurso} />}
        {aLaVista.length > 0 && (
          <section aria-label="Mis eventos" className="flex flex-col gap-space-md">
            <Titulo verTodos={{ to: '/eventos?ver=mios', texto: 'Ver todos' }}>Mis eventos</Titulo>
            <ul className={GRILLA}>{aLaVista.map((e) => <li key={e.id}><TarjetaMia mia={e.mia} /></li>)}</ul>
          </section>
        )}
        {mias.length === 0 && !inscripciones.isLoading && (
          <section aria-label="Mis eventos" className="flex flex-wrap items-center justify-between gap-space-lg px-space-md py-space-lg md:p-space-xl bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-60%">
            <div className="flex flex-col gap-2 min-w-0">
              <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">No estás en ningún evento</h1>
              <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl">
                Buscá una fecha cerca tuyo y anotate.{sesion ? '' : ' Si ya te anotaste, entrá a tu cuenta para verla.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to="/eventos" className={BOTON_PRINCIPAL}>Ver eventos</Link>
              {sesion ? <Link to="/ligas" className={BOTON_SECUNDARIO}>Ver ligas</Link> : <Link to="/entrar" className={BOTON_SECUNDARIO}>Entrar</Link>}
            </div>
          </section>
        )}
      </div>
    </>
  )
}

function MiRepechaje({ evento: e }: { evento: Evento }) {
  const anio = useTemporadas().data?.find((t) => t.abierta)?.anio
  const liga = e.nombre.replace(/^Repechaje /, '')
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  return (
    <section aria-label="Tu repechaje" className="contenedor pt-4 md:pt-7">
      <Link to={`/eventos/${e.id}`} className="flex items-center justify-between gap-4 p-4 md:px-6 border-l-[3px] border-primary bg-gradient-to-r from-secondary-container to-surface-container-low to-75% hover:brightness-125">
        <span>
          <span className="block font-body-sm text-body-sm font-semibold text-primary">Repechaje al Nacional{anio ? ` ${anio}` : ''}</span>
          <span className="block font-headline-sm text-2xl font-semibold text-on-surface">Jugás el repechaje de {/^liga/i.test(liga) ? `la ${liga}` : liga}</span>
          <span className="block font-body-md text-body-md text-on-surface-variant">
            {m && `${m.largo}, ${m.hora}, en `}{e.tienda}. Son {e.cupo}, eliminación directa: el que gana va al Nacional.
          </span>
        </span>
        <Icono nombre="chevron_right" className="text-primary" />
      </Link>
    </section>
  )
}

function TarjetaMia({ mia }: { mia: MiInscripcion }) {
  const e = mia.evento
  const tienda = useTiendasActivas().data?.find((t) => t.id === e.tiendaId)
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  const enCurso = e.estado === 'EN_CURSO'
  const faltaMazo = !enCurso && mia.lugarEspera === null && e.pideLista && !mia.deckList
  return (
    <article aria-label={e.nombre} className="h-full flex flex-col gap-4 p-4 md:p-6 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-60%">
      <div className="flex-1 flex items-center gap-4">
        <span className="flex-none w-13 text-center font-body-sm text-body-sm leading-[17px] text-on-surface-variant datos">
          {m ? <>{m.semana}<span className="block font-headline-md text-[34px] leading-[34px] text-primary lining-nums">{m.numero}</span>{m.hora}</> : 'Sin día'}
        </span>
        <span className="flex-1 min-w-0">
          <h3 className="font-headline-sm text-[22px] leading-6 font-semibold text-on-surface">{e.nombre}</h3>
          <span className="font-body-sm text-body-sm text-on-surface-variant">{[e.tienda, tienda?.provincia].filter(Boolean).join(', ')}</span>
        </span>
        <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-10 w-10" />
      </div>
      <p className={`font-body-md text-body-md ${faltaMazo ? 'font-semibold text-primary-fixed' : 'text-on-surface-variant'}`}>
        {enCurso ? 'Se juega ahora' : mia.lugarEspera !== null ? miEstado(mia) : faltaMazo ? 'Te falta enviar el mazo' : e.pideLista ? 'Mazo enviado' : 'No pide mazo'}
      </p>
      {enCurso ? <Link to="/mesa" className={BOTON_PRINCIPAL}>Panel de partido</Link> : (
        <div className="flex flex-wrap gap-2">
          <Link to={`/eventos/${e.id}${faltaMazo ? '/mazo' : ''}`} className={`flex-1 ${BOTON_PRINCIPAL} !px-2`}>{faltaMazo ? 'Enviar mazo' : 'Ver evento'}</Link>
          <Bajarme mia={mia} clase={`flex-1 ${BOTON_SECUNDARIO} !px-2`} />
        </div>
      )}
    </article>
  )
}

/** Estoy en plena partida: mi mesa, contra quién y las vidas. */
function Jugando({ mesa, rival, evento }: { mesa: MiMesa; rival: LadoMesa; evento: Evento }) {
  const lado = (l: LadoMesa, mio: boolean) => (
    <span className={`min-w-0 flex-1 ${mio ? '' : 'text-right'}`}>
      <span className="block truncate text-[15px] font-semibold">{mio ? 'Vos' : l.nombre}</span>
      <span className={`block font-headline-lg text-[56px] md:text-[72px] leading-none lining-nums ${mio ? 'text-primary' : 'text-on-surface'}`}>{l.vidas}</span>
    </span>
  )
  return (
    <section aria-label="Mi partida" className="grid grid-cols-1 lg:grid-cols-2 gap-5 lg:gap-10 p-space-md md:p-8 bg-gradient-to-br from-secondary-container to-surface-container-low to-70%">
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-4">
          <span className="flex items-center gap-2.5 font-semibold text-primary"><span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />Estás jugando</span>
          <RelojRonda reloj={mesa.reloj} enLinea />
        </div>
        <h1 className="font-headline-lg text-[44px] md:text-[60px] leading-[1.1] font-semibold text-on-surface">{mesa.mesa ? `Mesa ${mesa.mesa}` : nombreRonda(mesa.etiqueta)}</h1>
        <p className="font-body-lg text-body-lg md:text-xl">Jugás contra <strong>{rival.nombre}</strong></p>
        <p className="text-on-surface-variant">{evento.nombre}. {nombreRonda(mesa.etiqueta, evento.rondasSuizas)}.</p>
      </div>
      <div className="flex flex-col gap-4">
        <div className="flex-1 flex items-center gap-4 px-5 py-4 bg-surface-container-lowest">
          {lado(mesa.yo, true)}
          <span className="text-center font-body-sm text-body-sm text-on-surface-variant">Vidas<span className="block">{mesa.paraGanar === 1 ? 'Se juega a 1' : 'Al mejor de 3'}</span></span>
          {lado(rival, false)}
        </div>
        <Link to="/mesa" className={BOTON_PRINCIPAL}>Panel de partido</Link>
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
    <Bloque titulo="En vivo" oscuro enVivo>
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
        {vivo?.etiqueta && <span className="font-body-sm text-body-sm font-semibold text-primary whitespace-nowrap">{nombreRonda(vivo.etiqueta, e.rondasSuizas)}</span>}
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
  const { data: tiendas = [] } = useTiendasActivas()
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const mias = useMisInscripciones({ enabled: esJugador }).data ?? []
  const { primero } = useTiendasSeguidas()
  const [zona, setZona] = useState('')
  const eventos = useProximos(PROXIMOS_A_LA_VISTA, zona)
  const tiendaDe = (e: Evento) => tiendas.find((t) => t.id === e.tiendaId)
  const proximos = primero(porJugar([...(eventos.data ?? [])].sort((a, b) => a.id - b.id)), (e) => e.tiendaId) // los de las tiendas que sigo y después el más próximo
    .filter((e) => !zona || tiendaDe(e)?.provincia === zona).slice(0, PROXIMOS_A_LA_VISTA)
  return (
    <Bloque titulo="Próximos eventos" verTodos={{ to: '/eventos', texto: 'Ver todos' }}>
      <FiltroZona zona={zona} elegir={setZona} />
      {eventos.isPending || (eventos.isPlaceholderData && !proximos.length) ? <Cargando texto="Cargando los eventos…" />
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

interface Posicion { id: string; nombre: string; donde: string; fecha: string; to: string; tiendas: number[]; filas: { posicion: number; id: number; nombre: string; fechas: number; puntos: number }[] }

/** Las ligas en juego y el Entretienda: se elige una y se ven sus primeros puestos. Sin ligas no ocupa lugar. */
function Posiciones() {
  const { primero } = useTiendasSeguidas()
  const { data: tiendas = [] } = useTiendasActivas()
  const { data: general } = useResumenGeneral()
  const yo = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  const [zona, setZona] = useState('')
  const [elegida, setElegida] = useState<string>()
  const tiendaDe = (id: number) => tiendas.find((x) => x.id === id)

  const ligas: Posicion[] = primero(useResumenLigas().data ?? [], (t) => t.liga.tiendaId).map(({ liga, filas }) => ({
    id: `l${liga.id}`, nombre: liga.nombre, donde: [liga.tienda, tiendaDe(liga.tiendaId)?.provincia].filter(Boolean).join(', '),
    fecha: textoFecha(liga), to: `/ligas/${liga.id}`, tiendas: [liga.tiendaId],
    filas: filas.map((f) => ({ posicion: f.posicion, id: f.jugadorId, nombre: f.nombre, fechas: f.eventosJugados, puntos: f.total })),
  }))
  if (general?.entretienda) {
    const suyas = general.entretienda.ligas
    ligas.push({
      id: 'e', nombre: general.entretienda.nombre, donde: 'Competencia especial', to: '/entretienda', tiendas: suyas.map((l) => l.tiendaId),
      fecha: [...new Set(suyas.map((l) => l.tienda))].join(', ').replace(/, ([^,]+)$/, ' y $1'),
      filas: general.filas.map((f) => ({ posicion: f.posicion, id: f.jugador.id, nombre: f.jugador.nombre, fechas: f.eventosJugados, puntos: f.total })),
    })
  }
  if (!ligas.length) return null
  const mia = (l: Posicion) => l.filas.find((f) => f.id === yo)
  const lista = ligas.filter((l) => !zona || l.tiendas.some((id) => tiendaDe(id)?.provincia === zona))
    .sort((a, b) => Number(!!mia(b)) - Number(!!mia(a))) // las que juego van primero
  const actual = lista.find((l) => l.id === elegida) ?? lista[0]
  return (
    <Bloque titulo="Posiciones de las ligas" oscuro verTodos={{ to: '/ligas', texto: 'Ver ligas' }}>
      <FiltroZona zona={zona} elegir={setZona} />
      {!actual ? <Vacio titulo={`No hay ligas en ${zona}`} /> : (
        // en el celular la tabla se abre debajo de su liga; en la compu, en la columna de al lado
        <ul aria-label="Ligas" className="flex flex-col lg:grid lg:grid-cols-[460px_1fr] gap-1 lg:gap-x-4" style={{ gridTemplateRows: `repeat(${lista.length}, max-content) 1fr` }}>
          {lista.map((l) => {
            const tienda = tiendaDe(l.tiendas[0])
            const abierta = l === actual
            return (
              <li key={l.id} className="lg:contents">
                <button type="button" aria-expanded={abierta} onClick={() => setElegida(l.id)}
                  className={`w-full lg:col-start-1 flex items-center gap-3 p-3 text-left transition-colors ${abierta ? 'bg-secondary-container' : filaClara(false)}`}>
                  {l.id === 'e' ? <img src="/lairen.webp" alt="" className="h-11 w-11 object-contain" /> : <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-11 w-11" />}
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-semibold text-on-surface">{l.nombre}</span>
                    <span className="block font-body-sm text-body-sm text-on-surface-variant">{l.donde}</span>
                  </span>
                  {mia(l) && (
                    <span className="text-right font-body-sm text-body-sm leading-4 text-on-surface">
                      <span className="block font-headline-sm text-2xl leading-6 text-primary lining-nums">{mia(l)!.posicion}.º</span>La jugás
                    </span>
                  )}
                  <Icono nombre="expand_more" className={`lg:hidden text-on-surface-variant ${abierta ? 'rotate-180' : ''}`} />
                </button>
                {abierta && <TablaCorta liga={l} yo={yo} filas={lista.length + 1} />}
              </li>
            )
          })}
        </ul>
      )}
    </Bloque>
  )
}

function TablaCorta({ liga, yo, filas }: { liga: Posicion; yo: number | null | undefined; filas: number }) {
  return (
    <div className="lg:col-start-2 flex flex-col gap-3 md:gap-4 p-3 lg:p-7 bg-surface-container-low" style={{ gridRow: `1 / span ${filas}` }}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 max-lg:px-2">
        <h3 className="max-lg:sr-only font-headline-sm text-[26px] leading-8 font-semibold text-on-surface">{liga.nombre}</h3>
        <span className="font-body-sm text-body-sm text-on-surface-variant">{liga.fecha}</span>
      </div>
      {liga.filas.length === 0 ? <p className="text-on-surface-variant">Cuando termine la primera fecha, la tabla aparece acá.</p> : (
        <table aria-label={`Posiciones de ${liga.nombre}`} className="w-full text-[15px]">
          <thead className="font-body-sm text-body-sm text-outline">
            <tr><th className="w-13"><span className="sr-only">Puesto</span></th><th className="pb-2 text-left font-normal">Jugador</th>
              <th className="pb-2 text-right font-normal">Fechas</th><th className="pb-2 pr-2 text-right font-normal">Puntos</th></tr>
          </thead>
          <tbody>
            {liga.filas.slice(0, PUESTOS_A_LA_VISTA).map((f, i) => (
              <tr key={f.id} className={`border-t border-surface-container-highest ${f.id === yo ? 'bg-dorado-oscuro' : ''} ${i >= PUESTOS_EN_CELULAR ? 'max-lg:hidden' : ''}`}>
                <td className={`w-13 h-10 lg:h-11 pl-2 font-semibold ${f.posicion === 1 ? 'text-primary' : 'text-outline'}`}>{f.posicion}</td>
                <td className="font-semibold"><Link to={`/jugadores/${f.id}`} className="hover:underline">{f.nombre}</Link>{f.id === yo && <span className="font-normal text-primary-fixed"> (vos)</span>}</td>
                <td className="text-right text-on-surface-variant">{f.fechas}</td>
                <td className="pr-2 text-right font-bold">{f.puntos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Link to={liga.to} className={`${BOTON_SECUNDARIO} lg:self-start`}>Ver la tabla completa</Link>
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
          {primero(tiendas.data, (t) => t.id).slice(0, TIENDAS_A_LA_VISTA).map((t, i) => (
            <li key={t.id} className={i >= TIENDAS_EN_CELULAR ? 'max-sm:hidden' : ''}>
              <Link to={`/tiendas/${t.id}`} className={`h-full flex items-center gap-4 p-4 md:p-5 transition-colors ${filaClara(false)}`}>
                <LogoTienda regla={t.regla} subido={urlLogo(t)} className="h-14 w-14" />
                <span className="min-w-0 font-body-sm text-body-sm text-on-surface-variant">
                  <span className="block font-title-md text-title-md text-on-surface">{t.nombre}</span>
                  <span className="block">{lugarDe(t)}</span>
                  {t.diaJuego && <span className="block">{cuandoJuega(t.diaJuego)}</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <p className="font-body-md text-body-md text-on-surface-variant">¿Tenés una tienda? Registrala y un admin la revisa antes de publicarla.</p>
        <Link to="/tiendas/registrar" className={`${BOTON_SECUNDARIO} max-sm:w-full`}>Registrar mi tienda</Link>
      </div>
    </Bloque>
  )
}
