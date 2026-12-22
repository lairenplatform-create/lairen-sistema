// B16: la página de una liga: la tabla (cada jugador se abre y muestra sus fechas, las descartadas tachadas), las
// fechas y cómo suma, con los ajustes.

import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useMiCuenta, useTablaLiga, useTiendasActivas } from '../api/consultas'
import type { FilaLiga, TablaLiga } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { TextoFecha } from '../componentes/TarjetaLiga'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { textoReglas, tipoLiga } from '../torneo/liga'
import { Arcos } from '../ui/Arcos'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { Pestanas } from '../ui/filtros'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'
import { Volver } from '../ui/Volver'
import { NoEncontrada } from './Errores'

const RENGLON = 'grid grid-cols-[34px_1fr_60px_60px] md:grid-cols-[34px_1fr_90px_90px] items-center gap-2 px-3 md:px-5 text-[15px]'

export function Liga() {
  const id = useIdParam('ligaId')
  const tabla = useTablaLiga(id)
  const { data: tiendas } = useTiendasActivas()
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  const [ver, setVer] = useState<'tabla' | 'fechas' | 'suma'>('tabla')
  useTitulo(tabla.data?.liga.nombre ?? 'Liga')

  if (id === undefined || (tabla.error instanceof ApiError && tabla.error.status === 404)) return <NoEncontrada />
  if (tabla.isPending) return <Cargando texto="Cargando la liga…" />
  if (tabla.isError) return <MensajeError error={tabla.error} reintentar={() => void tabla.refetch()} />
  const { liga } = tabla.data
  const tienda = tiendas?.find((t) => t.id === liga.tiendaId)

  return (
    <div className="contenedor py-space-xl flex flex-col gap-space-xl">
      <header className="flex flex-col gap-5.5">
        <Volver to="/ligas" />
        <div className="flex items-center gap-4 md:gap-6">
          <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-18 w-18 md:h-26 md:w-26" />
          <div className="min-w-0 flex flex-col gap-1.5">
            <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-balance text-on-surface">{liga.nombre}</h1>
            <p className="font-body-lg text-body-lg text-on-surface-variant">
              <Link to={`/tiendas/${liga.tiendaId}`} className="hover:underline">{liga.tienda}</Link>{tienda?.provincia && `, ${tienda.provincia}`} · {tipoLiga(liga)}{liga.cerrada && ' · Cerrada'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-x-4.5 gap-y-2"><Arcos liga={liga} grande /><TextoFecha liga={liga} /></div>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,366px)] items-start gap-7 lg:gap-14">
        <div className="min-w-0 flex flex-col gap-5">
          <Pestanas etiqueta="Qué ver de la liga" valor={ver} elegir={setVer}
            opciones={[{ valor: 'tabla', texto: 'Tabla' }, { valor: 'fechas', texto: 'Fechas' }, { valor: 'suma', texto: 'Cómo suma' }]} />
          {ver === 'fechas' ? <Fechas tabla={tabla.data} /> : ver === 'suma' ? <ComoSuma tabla={tabla.data} />
            : liga.cerrada ? <TablaFinal tabla={tabla.data} />
              : tabla.data.filas.length === 0 ? <Vacio titulo="Todavía no hay resultados">Cuando termine la primera fecha, la tabla aparece acá.</Vacio>
                : <TablaDeLiga tabla={tabla.data} miId={miId} />}
        </div>
        <Lateral tabla={tabla.data} miId={miId} />
      </div>
    </div>
  )
}

/** A la derecha: cómo voy y la fecha que se juega ahora o la próxima. */
function Lateral({ tabla: { liga, filas }, miId }: { tabla: TablaLiga; miId: number | null | undefined }) {
  const mia = filas.find((f) => f.jugadorId === miId)
  const lider = filas[0]
  const fecha = liga.fechas.find((f) => f.estado === 'EN_CURSO') ?? liga.fechas.find((f) => f.estado === 'PROXIMA')
  const m = fecha?.inicio ? momentoArgentina(fecha.inicio) : null
  const ahora = fecha?.estado === 'EN_CURSO'
  if (!mia && !fecha) return null
  return (
    <div className="order-first lg:order-none flex flex-col gap-2">
      {mia && (
        <section aria-label="Cómo voy" className="flex items-center gap-4 p-5 md:px-7 bg-gradient-to-br from-secondary-container to-surface-container-low to-70%">
          <span className="font-headline-lg text-[56px] leading-none font-semibold text-primary lining-nums">{mia.posicion}.º</span>
          <span>
            <strong className="block font-headline-sm text-headline-sm font-semibold">{mia.total} puntos</strong>
            <span className="text-on-surface-variant">{mia.total < lider.total ? `A ${lider.total - mia.total} de ${lider.nombre}` : 'Vas primero'}</span>
          </span>
        </section>
      )}
      {fecha && (
        <section aria-label="Fecha" className="flex flex-col gap-1 p-5 md:px-7 bg-surface-container-low">
          <span className="font-body-sm text-body-sm text-primary">{ahora ? 'Se juega ahora' : 'La próxima fecha'}</span>
          <h2 className="font-headline-sm text-2xl font-semibold">{fecha.nombre}</h2>
          {!ahora && m && <span className="text-on-surface-variant">{m.largo}, {m.hora}</span>}
          <Link to={`/eventos/${fecha.id}`} className={`${ahora ? BOTON_PRINCIPAL : BOTON_SECUNDARIO} mt-3`}>{ahora ? 'Ver cómo va' : 'Ver la fecha'}</Link>
        </section>
      )}
    </div>
  )
}

function TablaDeLiga({ tabla, miId }: { tabla: TablaLiga; miId: number | null | undefined }) {
  return (
    <div className="flex flex-col gap-3.5">
      <div>
        <div aria-hidden="true" className={`${RENGLON} pb-2 !text-[13px] text-outline`}><span /><span>Jugador</span><span className="text-right">Fechas</span><span className="text-right">Puntos</span></div>
        <ol aria-label="Tabla de la liga">
          {tabla.filas.map((f) => <Jugador key={f.jugadorId} fila={f} tabla={tabla} yo={f.jugadorId === miId} />)}
        </ol>
      </div>
      <p className="font-body-md text-body-md text-on-surface-variant">Tocá un jugador para ver sus puntos en cada fecha.</p>
    </div>
  )
}

function Jugador({ fila: f, tabla, yo }: { fila: FilaLiga; tabla: TablaLiga; yo: boolean }) {
  const [abierto, setAbierto] = useState(yo)
  const ajuste = tabla.ajustes.filter((a) => a.jugadorId === f.jugadorId).reduce((s, a) => s + a.puntos, 0)
  const primero = f.posicion === 1
  return (
    <li className={`border-t border-surface-container-highest ${yo ? 'bg-dorado-oscuro' : abierto ? 'bg-surface-container-low' : ''}`}>
      <button type="button" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}
        aria-label={`${f.posicion}.º ${f.nombre}, ${f.total} puntos en ${f.eventosJugados} ${f.eventosJugados === 1 ? 'fecha' : 'fechas'}`}
        className={`${RENGLON} w-full min-h-12 text-left datos`}>
        <span className={`font-semibold ${primero ? 'text-primary' : 'text-outline'}`}>{f.posicion}</span>
        <span className={`min-w-0 flex items-center gap-2 font-semibold ${primero ? 'text-primary' : ''}`}>
          <span className="truncate">{f.nombre}</span>
          {yo && <span className="font-normal text-primary-fixed">(vos)</span>}
          {primero && <Icono nombre="crown" relleno className="text-[18px]" />}
        </span>
        <span className="text-right text-on-surface-variant">{f.eventosJugados}</span>
        <span className="text-right font-bold">{f.total}</span>
      </button>
      {abierto && (
        <div className="flex flex-col gap-2 px-3 md:px-5 pt-0.5 pb-3.5">
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(72px,1fr))] gap-1">
            {f.eventos.map((e, i) => (
              <li key={e.eventoId} className="px-1 py-2 text-center bg-surface-container-lowest">
                <span className="block text-xs text-outline">Fecha {i + 1}</span>
                <span className={`block pt-0.5 text-base font-semibold ${e.descartada ? 'line-through decoration-2 decoration-error text-outline' : e.puntos === null ? 'text-outline' : ''}`}>{e.puntos ?? '—'}</span>
              </li>
            ))}
            {ajuste !== 0 && (
              <li className="px-1 py-2 text-center bg-surface-container-lowest">
                <span className="block text-xs text-outline">Ajuste</span>
                <span className={`block pt-0.5 text-base font-semibold ${ajuste > 0 ? 'text-primary' : 'text-error'}`}>{ajuste > 0 && '+'}{ajuste}</span>
              </li>
            )}
          </ul>
          <span className="flex flex-wrap justify-between gap-3 font-body-sm text-body-sm text-on-surface-variant">
            {f.eventos.some((e) => e.descartada) && 'Las tachadas no cuentan.'}
            <Link to={`/jugadores/${f.jugadorId}`} className="text-primary underline">Ver su perfil</Link>
          </span>
        </div>
      )}
    </li>
  )
}

/** B18: la tabla final guardada al cerrar la liga, con los que clasificaron. */
function TablaFinal({ tabla }: { tabla: TablaLiga }) {
  return (
    <table aria-label="Tabla final" className="w-full text-[15px] datos">
      <thead className="font-body-sm text-body-sm text-outline">
        <tr>
          <th className="w-14 pb-2"><span className="sr-only">Puesto</span></th><th className="pb-2 text-left font-normal">Jugador</th>
          <th className="pb-2 text-right font-normal">Fechas</th><th className="pb-2 pr-3 md:pr-5 text-right font-normal">Puntos</th>
        </tr>
      </thead>
      <tbody>
        {tabla.finales.map((f) => (
          <tr key={`${f.posicion}-${f.nombre}`} className="border-t border-surface-container-highest">
            <td className={`h-12 pl-3 md:pl-5 font-semibold ${f.posicion === 1 ? 'text-primary' : 'text-outline'}`}>{f.posicion}</td>
            <td className="font-semibold">
              {f.jugadorId ? <Link to={`/jugadores/${f.jugadorId}`} className="hover:underline">{f.nombre}</Link> : f.nombre}
              {f.clasificado && <span className="ml-2 px-2 py-0.5 bg-primary text-on-primary font-label-sm text-label-sm">Clasificado</span>}
            </td>
            <td className="text-right text-on-surface-variant">{f.fechasJugadas}</td>
            <td className="pr-3 md:pr-5 text-right font-bold">{f.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Fechas({ tabla: { liga, filas } }: { tabla: TablaLiga }) {
  if (liga.fechas.length === 0) return <Vacio titulo="Todavía no tiene fechas" />
  const ganador = (id: number) => filas.find((f) => f.eventos.some((e) => e.eventoId === id && e.posicion === 1))?.nombre
  return (
    <ol aria-label="Fechas" className="flex flex-col gap-1">
      {liga.fechas.map((f) => {
        const m = f.inicio ? momentoArgentina(f.inicio) : null
        return (
          <li key={f.id}>
            <Link to={`/eventos/${f.id}`} className={`flex items-center justify-between gap-3.5 min-h-17 px-4 md:px-5 py-2.5 ${filaClara(f.estado === 'EN_CURSO')}`}>
              <span>
                <span className="block font-headline-sm text-headline-sm">{f.nombre}</span>
                {m && <span className="block font-body-sm text-body-sm text-on-surface-variant">{m.largo}, {m.hora}</span>}
              </span>
              {f.estado === 'EN_CURSO' ? <span className="font-semibold text-primary">Se juega ahora</span>
                : ganador(f.id) && <span className="flex items-center gap-2 text-[15px] font-bold text-primary"><Icono nombre="crown" relleno className="text-[18px]" />{ganador(f.id)}</span>}
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

function ComoSuma({ tabla: { liga, ajustes } }: { tabla: TablaLiga }) {
  return (
    <div className="flex flex-col gap-space-lg">
      <ul aria-label="Reglas">
        {textoReglas(liga.reglas).map((r) => <li key={r} className="flex items-center min-h-15 py-2 border-b border-surface-container-highest text-[15px]">{r}</li>)}
      </ul>
      {ajustes.length > 0 && (
        <div>
          <h2 className="pb-2 font-headline-sm text-[22px] font-semibold">Ajustes</h2>
          <ul aria-label="Ajustes">
            {ajustes.map((a) => (
              <li key={a.id} className="py-3 border-t border-surface-container-highest text-[15px]">
                <span className={a.puntos > 0 ? 'text-primary' : 'text-error'}>{a.puntos > 0 ? '+' : ''}{a.puntos}</span> {a.jugador}
                <span className="text-on-surface-variant"> · {a.motivo}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
