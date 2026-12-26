// Mi perfil en Usuario (/cuenta): mi ficha (clasificaciones, ganadas y perdidas, lo que gané) y las pestañas
// Resultados, Rivales y Mi cuenta.

import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { usePartidos, useSubirMiFoto, useTiendasActivas } from '../../api/consultas'
import type { EventoJugado, JugadorRef, PartidoJugador, Perfil, ResultadoPartido, TiendaDetalle as Tienda } from '../../api/tipos'
import { Pases } from '../../componentes/Pases'
import { nombreRonda } from '../../torneo/evento'
import { rivalidadesDe } from '../../torneo/rivales'
import { cuantas, titulosDe, unir, type Titulo } from '../../torneo/titulos'
import { BOTON_SECUNDARIO, filaClara } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { EstadoEvento } from '../../ui/EstadoEvento'
import { Pestanas } from '../../ui/filtros'
import { diaMes } from '../../ui/formato'
import { ARCO, FotoPerfil } from '../../ui/FotoPerfil'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { urlLogo } from '../../ui/tiendas'
import { EN_MI_CUENTA } from './hojas'
import { ErrorFormulario } from './piezas'

/** Con una hoja abierta (Mis datos, Mi vitrina), va en lugar de las pestañas; en el celular, sola.
    En el celular las pestañas van después del nombre, y los pases y los números de la ficha al final. */
export function MiPerfil({ perfil, avisos, cuenta, hoja }: { perfil: Perfil; avisos: ReactNode; cuenta: ReactNode; hoja?: ReactNode }) {
  const { data: tiendas = [] } = useTiendasActivas()
  const [ver, setVer] = useState<'resultados' | 'rivales' | 'cuenta'>(useLocation().hash === EN_MI_CUENTA ? 'cuenta' : 'resultados')
  return (
    <div className="contenedor pt-5 pb-8 md:py-space-xl grid grid-cols-1 lg:grid-cols-[340px_1fr] items-start gap-5 lg:gap-14">
      {!hoja && <div className="lg:col-span-2 flex flex-col gap-5 empty:hidden">{avisos}</div>}
      <div className={hoja ? 'hidden lg:block' : 'max-lg:contents'}><Ficha perfil={perfil} tiendas={tiendas} /></div>
      {hoja ?? (
        <div className="min-w-0 flex flex-col gap-5 max-lg:order-1">
          <Pestanas etiqueta="Qué ver" valor={ver} elegir={setVer} opciones={[
            { valor: 'resultados', texto: 'Resultados' }, { valor: 'rivales', texto: 'Rivales' }, { valor: 'cuenta', texto: 'Mi cuenta' }]} />
          {ver === 'cuenta' ? cuenta : ver === 'resultados' ? <Resultados perfil={perfil} tiendas={tiendas} /> : <Rivales perfil={perfil} />}
        </div>
      )}
    </div>
  )
}

// ------------------------------------------------------------------ ficha

function Ficha({ perfil, tiendas }: { perfil: Perfil; tiendas: Tienda[] }) {
  const suTienda = tiendas.find((t) => t.id === perfil.tiendaId)
  const { torneos, ligas } = titulosDe(perfil.historial)
  const fechas = perfil.historial.filter((h) => h.deLiga).length
  return (
    <aside aria-label="Mi perfil" className="max-lg:contents lg:flex flex-col lg:gap-5 lg:p-7 lg:bg-gradient-to-b lg:from-dorado-oscuro lg:to-surface-container-low lg:to-40%">
      <div className="flex lg:flex-col items-center lg:items-start gap-4 lg:gap-5">
        <Foto perfil={perfil} />
        <div className="min-w-0">
          <h1 className="font-headline-lg text-[34px] lg:text-[44px] leading-[1.1] font-semibold text-balance text-on-surface">{perfil.nombre}</h1>
          <p className="pt-1 text-sm leading-[21px] text-on-surface-variant">
            Jugador n.º {perfil.id}<br />
            {perfil.provincia}{perfil.provincia && suTienda && ', '}{suTienda && `${perfil.provincia ? 'juega' : 'Juega'} en ${suTienda.nombre}`}
          </p>
        </div>
      </div>
      <div className="flex flex-col gap-1.5 max-lg:order-2">
        <Pases perfil={perfil} soyYo />
        <Link to="/clasificados" className="self-start text-sm leading-6 text-primary underline hover:text-primary-fixed">Ver clasificados</Link>
      </div>
      <div className="max-lg:order-3 flex flex-col gap-4 p-4 lg:p-0 lg:pt-5 bg-surface-container-low lg:bg-transparent lg:border-t border-surface-container-highest">
        <Balance perfil={perfil} />
        <p className="flex items-center gap-3.5 border-t border-surface-container-highest pt-3.5 text-[15px] leading-5 font-semibold">
          <span className="font-headline-md text-[38px] leading-none lining-nums">{perfil.historial.length}</span>
          <span>{perfil.historial.length === 1 ? 'Torneo jugado' : 'Torneos jugados'}
            {fechas > 0 && <span className="block text-[13px] leading-[18px] font-normal text-on-surface-variant">
              {unir([cuantas(fechas, 'fecha de liga', 'fechas de liga'), cuantas(perfil.historial.length - fechas, 'torneo', 'torneos')])}
            </span>}
          </span>
        </p>
        <div className="flex flex-col gap-4.5 border-t border-surface-container-highest pt-4">
          <Ganados titulo="Torneos ganados" vacio="Todavía ninguno." titulos={torneos} />
          <Ganados titulo="Ligas ganadas" vacio="Todavía ninguna." titulos={ligas} />
        </div>
      </div>
    </aside>
  )
}

/** Mi foto, que se cambia tocándola. */
function Foto({ perfil }: { perfil: Perfil }) {
  const subir = useSubirMiFoto()
  const texto = perfil.foto ? 'Cambiar foto' : 'Elegir foto'
  return (
    <div className="flex-none flex flex-col gap-3">
      <label className={`relative self-start cursor-pointer rounded-t-full focus-within:outline-2 focus-within:outline-primary ${subir.isPending ? 'opacity-50 pointer-events-none' : ''}`}>
        <FotoPerfil foto={perfil.foto} nombre={perfil.nombre} className={`w-19 h-23 lg:w-30 lg:h-37 text-[44px] lg:text-[72px] ${ARCO}`} />
        <span aria-hidden="true" className="absolute -right-2 -bottom-2 w-8.5 h-8.5 grid place-items-center rounded-full bg-primary text-on-primary ring-3 ring-surface">
          <Icono nombre="photo_camera" className="text-[18px]" />
        </span>
        <input type="file" accept="image/*" aria-label={texto} className="sr-only"
          onChange={(e) => { const foto = e.target.files?.[0]; if (foto) subir.mutate(foto); e.target.value = '' }} />
      </label>
      <ErrorFormulario error={subir.error} />
    </div>
  )
}

const TROFEOS_A_LA_VISTA = 4

function Ganados({ titulo, vacio, titulos }: { titulo: string; vacio: string; titulos: Titulo[] }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-[15px] leading-5 font-semibold">{titulo}</h2>
        {titulos.length > TROFEOS_A_LA_VISTA && (
          <Link to="/cuenta/vitrina" aria-label={`Ver más, ${titulo.toLowerCase()}`} className="inline-flex items-center min-h-11 -my-3 text-sm font-semibold text-primary underline hover:text-primary-fixed">Ver más</Link>
        )}
      </div>
      {titulos.length === 0 ? <p className="text-sm text-on-surface-variant">{vacio}</p> : (
        <ul className="grid grid-cols-4 gap-1">
          {titulos.slice(0, TROFEOS_A_LA_VISTA).map((t) => (
            <li key={t.eventoId} className="min-w-0 flex flex-col items-center text-center text-xs leading-4">
              <img src={`/trofeos/${t.trofeo}.webp`} alt="" className="w-12 h-12 object-contain" />
              <span className="pt-1.5 font-semibold text-balance break-words hyphens-auto max-w-full">{t.nombre}</span>
              <span className="text-on-surface-variant">{t.corto}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** Partidas ganadas, perdidas y empatadas, con su porcentaje y la barra. */
function Balance({ perfil: { record: r } }: { perfil: Perfil }) {
  const total = r.victorias + r.derrotas + r.empates
  const partes = [
    { texto: r.victorias === 1 ? 'Ganada' : 'Ganadas', n: r.victorias, color: 'text-primary', barra: 'bg-primary' },
    { texto: r.derrotas === 1 ? 'Perdida' : 'Perdidas', n: r.derrotas, color: 'text-error', barra: 'bg-[#a8423f]' },
    { texto: r.empates === 1 ? 'Empatada' : 'Empatadas', n: r.empates, color: 'text-on-surface', barra: 'bg-outline' },
  ].map((p) => ({ ...p, pct: total ? Math.round((p.n * 100) / total) : 0 }))
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 gap-2">
        {partes.map((p) => (
          <div key={p.texto}>
            <dt className="font-body-sm text-body-sm text-on-surface-variant">{p.texto}</dt>
            <dd className={`font-headline-md text-[38px] leading-10 font-semibold lining-nums ${p.color}`}>{p.n}</dd>
            <dd className="text-[15px] font-semibold">{p.pct}%</dd>
          </div>
        ))}
      </dl>
      <span aria-hidden="true" className="flex gap-0.5 h-2 bg-surface-container-highest">{partes.map((p) => <span key={p.texto} className={p.barra} style={{ width: `${p.pct}%` }} />)}</span>
    </div>
  )
}

// -------------------------------------------------------------- resultados

const RESULTADOS_A_LA_VISTA = 5

/** Cómo se dice y de qué color va. */
const RESULTADO: Record<ResultadoPartido, { texto: string; clase: string }> = {
  VICTORIA: { texto: 'Ganaste', clase: 'font-bold text-primary' },
  DERROTA: { texto: 'Perdiste', clase: 'font-semibold text-error' },
  EMPATE: { texto: 'Empataste', clase: 'font-semibold text-on-surface-variant' },
  BYE: { texto: 'Pase gratis', clase: 'font-semibold text-on-surface-variant' },
  EN_JUEGO: { texto: 'En juego', clase: 'text-on-surface' },
}

function Resultados({ perfil, tiendas }: { perfil: Perfil; tiendas: Tienda[] }) {
  const { data: partidos = [] } = usePartidos(perfil.id)
  const [todos, setTodos] = useState(false)
  const { historial } = perfil
  if (historial.length === 0) return <Vacio titulo="Todavía no jugaste ningún evento" />
  return (
    <>
      <ul aria-label="Resultados" className="flex flex-col gap-1">
        {historial.slice(0, todos ? undefined : RESULTADOS_A_LA_VISTA).map((h, i) => (
          <Resultado key={h.eventoId} evento={h} primero={i === 0} tienda={tiendas.find((t) => t.id === h.tiendaId)}
            partidos={partidos.filter((p) => p.eventoId === h.eventoId).sort((a, b) => a.ronda - b.ronda)} />
        ))}
      </ul>
      {historial.length > RESULTADOS_A_LA_VISTA && (
        <button type="button" onClick={() => setTodos(!todos)} className={`${BOTON_SECUNDARIO} self-start`}>{todos ? 'Ver menos' : `Ver los ${historial.length}`}</button>
      )}
    </>
  )
}

function Resultado({ evento: h, primero, tienda, partidos }: { evento: EventoJugado; primero: boolean; tienda: Tienda | undefined; partidos: PartidoJugador[] }) {
  const [abierto, setAbierto] = useState(primero)
  const gano = h.estado === 'TERMINADA' && h.posicion === 1
  return (
    <li className="bg-surface-container-low">
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        className={`w-full flex items-center gap-4 min-h-17 px-4 md:px-5 py-2.5 text-left transition-colors ${filaClara(abierto)}`}>
        <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-11 w-11" />
        <span className="flex-1 min-w-0">
          <span className="block font-headline-sm text-headline-sm text-on-surface">{h.nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{[diaMes(h.dia), textoBalance(h.record)].filter(Boolean).join('. ')}</span>
        </span>
        <span className={`flex-none flex items-center gap-1.5 font-headline-sm text-2xl font-semibold lining-nums ${gano ? 'text-primary' : 'text-on-surface'}`}>
          {h.estado === 'EN_CURSO' ? <EstadoEvento estado="EN_CURSO" /> : (
            <span className="flex flex-col items-end leading-[1.1]">
              <span className="flex items-center gap-1.5">{gano && <Icono nombre="crown" relleno className="text-[18px]" />}{h.posicion}.º</span>
              <span className="font-body-sm text-[13px] leading-[18px] font-normal text-on-surface-variant">de {h.jugaron}</span>
            </span>
          )}
        </span>
      </button>
      {abierto && (
        <div className="px-4 md:px-5 pb-3">
          <ul>
            {partidos.map((p) => {
              const r = RESULTADO[p.resultado]
              return (
                <li key={p.ronda} className="grid grid-cols-[84px_1fr_auto] items-center gap-2 min-h-11 border-t border-surface-container-highest text-[15px] first:border-t-0">
                  <span className="font-body-sm text-body-sm text-outline">{nombreRonda(p.etiquetaRonda)}</span>
                  {p.rival && <Rival rival={p.rival} resultado={p.resultado} />}
                  <span className={`col-start-3 flex items-center gap-1.5 ${r.clase}`}>{p.resultado === 'VICTORIA' && <Icono nombre="crown" relleno className="text-[18px]" />}{r.texto}</span>
                </li>
              )
            })}
          </ul>
          <Link to={`/eventos/${h.eventoId}`} className="inline-block pt-2 text-primary underline hover:text-primary-fixed">Ver el evento</Link>
        </div>
      )}
    </li>
  )
}

/** El rival de una ronda: tachado si le gané, con la corona si me ganó. */
function Rival({ rival, resultado }: { rival: JugadorRef; resultado: ResultadoPartido }) {
  const clase = resultado === 'VICTORIA' ? 'text-on-surface-variant line-through decoration-[#a8423f] decoration-2'
    : resultado === 'DERROTA' ? 'font-bold text-primary hover:underline' : 'hover:underline'
  return (
    <span className="min-w-0 flex items-center gap-1.5">
      {resultado === 'DERROTA' && <Icono nombre="crown" relleno className="flex-none text-[18px] text-primary" />}
      <Link to={`/jugadores/${rival.id}`} className={`truncate ${clase}`}>{rival.nombre}</Link>
    </span>
  )
}

/** "3 ganadas, 1 perdida". */
function textoBalance(r: Pick<Perfil['record'], 'victorias' | 'empates' | 'derrotas'>) {
  const parte = (n: number, uno: string) => (n ? `${n} ${uno}${n === 1 ? '' : 's'}` : null)
  return [parte(r.victorias, 'ganada'), parte(r.empates, 'empatada'), parte(r.derrotas, 'perdida')].filter(Boolean).join(', ')
}

// ---------------------------------------------------------------- rivales

/** Cómo le fue contra cada uno: ganadas, empatadas y perdidas. */
function Rivales({ perfil }: { perfil: Perfil }) {
  const partidos = usePartidos(perfil.id)
  if (partidos.isPending) return <Cargando texto="Cargando los rivales…" />
  if (partidos.isError) return <MensajeError error={partidos.error} reintentar={() => void partidos.refetch()} />
  const rivales = rivalidadesDe(partidos.data)
  if (rivales.length === 0) return <Vacio titulo="Todavía no jugaste contra nadie" />
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-on-surface-variant">Tus partidas contra cada uno: ganadas, empatadas y perdidas.</p>
      <ul aria-label="Rivales" className="lg:columns-2 lg:gap-10">
        {rivales.map((r) => {
          const ancho = (n: number) => ({ width: `${(n * 100) / r.partidos}%` })
          return (
            <li key={r.rival.id} className="break-inside-avoid border-b border-surface-container-highest">
              <Link to={`/jugadores/${r.rival.id}`} className="group flex flex-col gap-2 py-3.5">
                <span className="flex items-baseline justify-between gap-4 text-[15px] leading-5">
                  <strong className="font-semibold text-on-surface group-hover:underline">{r.rival.nombre}</strong>
                  <span className="text-sm text-right text-on-surface-variant">{textoBalance(r)}</span>
                </span>
                <span aria-hidden="true" className="flex gap-0.5 h-1.5">
                  {r.victorias > 0 && <span className="bg-primary" style={ancho(r.victorias)} />}
                  {r.empates > 0 && <span className="bg-outline" style={ancho(r.empates)} />}
                  {r.derrotas > 0 && <span className="bg-[#a8423f]" style={ancho(r.derrotas)} />}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
