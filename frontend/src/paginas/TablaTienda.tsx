// Tabla de tienda, con el color y el logo de cada tienda. En lugar del "Ecosistema" y el "Duelo estelar" (el back no tiene esos datos) va el
// historial de eventos de la tienda. Sin puntos brutos, récord ni estatus: las tablas no los traen.
// Sin pestañas: para cambiar de tienda se usa el menú "Tiendas" del header o de la barra inferior.

import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useEventos, useTablaTienda, useTienda, useTiendas } from '../api/consultas'
import type { Evento, FilaTabla, Tabla, Tienda } from '../api/tipos'
import { InfoTienda } from '../componentes/InfoTienda'
import { LigasDeTienda } from '../componentes/LigasDeTienda'
import { ProximosEventos } from '../componentes/ProximosEventos'
import { SobreLaTienda } from '../componentes/SobreLaTienda'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { REGLA_TIENDA } from '../torneo/reglas'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { diaCorto, inicial, momentoArgentina, porcentaje, romano } from '../ui/formato'
import { EstadoEvento } from '../ui/EstadoEvento'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { heraldica, type Heraldica } from '../ui/tiendas'
import { NoEncontrada } from './Errores'

export function TablaTienda() {
  const tiendaId = useIdParam('tiendaId')
  const { data: tiendas, isPending: cargandoTiendas } = useTiendas()
  const tienda = tiendas?.find((t) => t.id === tiendaId)
  const tabla = useTablaTienda(tienda?.id)
  const { data: eventos } = useEventos(tienda ? { tienda: tienda.id } : {})
  const { data: pagina } = useTienda(tiendaId)
  useTitulo(tienda ? `Tabla de ${tienda.nombre}` : 'Tabla de tienda')

  if (cargandoTiendas) return <Cargando />
  if (!tienda || (tabla.error instanceof ApiError && tabla.error.status === 404)) return <NoEncontrada />

  const h = heraldica(tienda.regla)
  const deLaTienda = eventos?.filter((f) => f.tiendaId === tienda.id)

  return (
    <div className="flex flex-col w-full">
      <section className="contenedor pt-space-lg flex flex-col gap-space-lg">

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-space-sm">
          <div>
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Tablas por tienda</span>
            <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">
              Tabla de {tienda.nombre}
            </h1>
          </div>
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
            Temporada I / <span className={h.texto}>{tienda.nombre}</span>
          </span>
        </div>

        <Encabezado tienda={tienda} h={h} tabla={tabla.data} eventos={deLaTienda} />
        <InfoTienda tienda={tienda} h={h} />
        {pagina && <SobreLaTienda tienda={pagina} />}
        <ProximosEventos tiendaId={tienda.id} vacio={false} />
        <LigasDeTienda tiendaId={tienda.id} />
      </section>

      <section className="contenedor py-space-xl">
        {tabla.isPending ? (
          <Cargando texto="Cargando la tabla…" />
        ) : tabla.isError || !tabla.data ? (
          <MensajeError error={tabla.error} reintentar={() => void tabla.refetch()} />
        ) : tabla.data.filas.length === 0 ? (
          <Vacio titulo="Todavía no hay resultados">
            Cuando termine el primer evento de {tienda.nombre}, su tabla aparece acá.
          </Vacio>
        ) : (
          <TablaDeTienda tabla={tabla.data} h={h}
            eventosTerminados={deLaTienda?.filter((f) => f.estado === 'TERMINADA').length} />
        )}
      </section>

      {deLaTienda && deLaTienda.length > 0 && (
        <section className="w-full bg-surface-container-lowest py-space-xl">
          <div className="contenedor">
            <EventosDeTienda tienda={tienda} eventos={deLaTienda} h={h} />
          </div>
        </section>
      )}
    </div>
  )
}

function Encabezado({ tienda, h, tabla, eventos }: {
  tienda: Tienda
  h: Heraldica
  tabla: Tabla | undefined
  eventos: Evento[] | undefined
}) {
  const terminadas = eventos?.filter((f) => f.estado === 'TERMINADA').length
  const programadas = eventos?.filter((f) => f.estado !== 'NO_JUGADA').length
  const enCurso = eventos?.find((f) => f.estado === 'EN_CURSO')
  // el próximo es el PROXIMA más cercano (vienen del más reciente al más viejo)
  const proxima = eventos?.filter((f) => f.estado === 'PROXIMA').at(-1)

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
      {/* Tarjeta de la tienda */}
      <div className={`lg:col-span-6 relative overflow-hidden bg-gradient-to-br ${h.degrade} p-space-md flex items-center gap-space-md`}>
        <div className={`absolute -left-10 -top-10 w-56 h-56 rounded-full blur-3xl pointer-events-none ${h.resplandor}`} />
        <LogoTienda regla={tienda.regla} className="relative h-24 w-24 md:h-32 md:w-32 drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]" />
        <div className="relative flex flex-col gap-space-xs min-w-0">
          <span className={`font-label-sm text-label-sm uppercase tracking-widest ${h.texto}`}>Sede oficial</span>
          <h2 className="font-headline-md text-headline-md text-on-surface">{tienda.nombre}</h2>
          <ul className="flex flex-col gap-1 font-body-sm text-body-sm text-on-surface-variant">
            {REGLA_TIENDA.puntos.slice(0, 2).map((r) => (
              <li key={r} className="flex gap-1.5"><span className="text-outline-variant">◆</span>{r}</li>
            ))}
          </ul>
          {tabla?.provisoria && (
            <span className="self-start mt-1 px-2 py-0.5 bg-surface-container-lowest font-label-sm text-label-sm uppercase tracking-widest text-primary">
              Provisoria: hay un evento en curso
            </span>
          )}
        </div>
      </div>

      {/* Métricas */}
      <div className="lg:col-span-6 grid grid-cols-3 gap-space-xs md:gap-space-md">
        <div className="bg-surface-container-low p-3 md:p-space-md flex flex-col justify-between gap-2">
          <span className="font-label-sm text-label-sm uppercase text-outline flex items-center justify-between">
            Eventos <Icono nombre="event_available" className="hidden md:inline text-[18px]" />
          </span>
          <span className="datos">
            <span className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">{terminadas ?? '—'}</span>
            {programadas !== undefined && <span className="font-title-md text-title-md text-outline"> /{programadas}</span>}
          </span>
          <div className="w-full bg-surface-container h-1 overflow-hidden">
            <div className={`h-full ${h.barra}`} style={{ width: `${programadas ? ((terminadas ?? 0) * 100) / programadas : 0}%` }} />
          </div>
        </div>
        <div className="bg-surface-container-low p-3 md:p-space-md flex flex-col justify-between gap-2">
          <span className="font-label-sm text-label-sm uppercase text-outline flex items-center justify-between">
            Jugadores <Icono nombre="groups" className="hidden md:inline text-[18px]" />
          </span>
          <span className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface datos">
            {tabla?.filas.length ?? '—'}
          </span>
          <span className="font-label-sm text-label-sm uppercase text-on-surface-variant">En su tabla</span>
        </div>
        <div className="bg-surface-container-low p-3 md:p-space-md flex flex-col justify-between gap-2">
          <span className="font-label-sm text-label-sm uppercase text-outline flex items-center justify-between">
            Próximo <Icono nombre="schedule" className={`hidden md:inline text-[18px] ${h.texto}`} />
          </span>
          {enCurso ? (
            <Link to="/en-vivo" className="flex flex-col gap-1 text-primary-container">
              <span className="flex items-center gap-1.5 font-title-md text-title-md">
                <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse" /> En vivo
              </span>
              <span className="font-label-sm text-label-sm uppercase">Ver evento ›</span>
            </Link>
          ) : proxima?.inicio ? (
            <Proxima inicio={proxima.inicio} h={h} />
          ) : (
            <span className="font-body-sm text-body-sm text-outline">Sin evento programado</span>
          )}
        </div>
      </div>
    </div>
  )
}

function Proxima({ inicio, h }: { inicio: string; h: Heraldica }) {
  const m = momentoArgentina(inicio)
  return (
    <span className="flex flex-col">
      <span className={`font-headline-sm text-headline-sm ${h.texto}`}>{m.dia}</span>
      <span className="font-title-md text-title-md text-on-surface datos">{m.evento} · {m.hora} hs</span>
    </span>
  )
}

/** "Ana Pérez" y "ana perez" coinciden. */
const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

function TablaDeTienda({ tabla, h, eventosTerminados }: { tabla: Tabla; h: Heraldica; eventosTerminados: number | undefined }) {
  const [filtro, setFiltro] = useState('')
  const filas = filtro.trim()
    ? tabla.filas.filter((f) => normalizar(f.jugador.nombre).includes(normalizar(filtro.trim())))
    : tabla.filas

  return (
    <div className="flex flex-col gap-space-md">
      <div className="bg-surface-container-low p-2 flex items-center gap-space-sm">
        <Icono nombre="filter_list" className="text-outline ml-1" />
        <label className="flex-1 max-w-md">
          <span className="sr-only">Filtrar por jugador</span>
          <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder="Filtrar por jugador…"
            className="w-full bg-surface-container-lowest text-on-surface placeholder:text-outline font-body-sm text-body-sm px-3 py-2 border border-[#27272a] outline-none focus:border-oro" />
        </label>
        <span className={`hidden sm:inline ml-auto px-3 py-1.5 font-label-sm text-label-sm uppercase tracking-wider ${h.pestanaActiva}`}>
          Puntos con descarte
        </span>
      </div>

      {filas.length === 0 ? (
        <Vacio titulo="Nadie coincide con ese nombre" />
      ) : (
        <>
          {/* Desktop */}
          <div className="hidden md:block bg-surface-container-lowest overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-outline font-label-sm text-label-sm uppercase tracking-widest">
                  <th scope="col" className="py-4 px-4 w-20 text-center">Pos</th>
                  <th scope="col" className="py-4 px-4">Jugador</th>
                  <th scope="col" className="py-4 px-4 text-center">Eventos</th>
                  <th scope="col" className={`py-4 px-4 text-right ${h.fondoSuave} ${h.texto}`}>Puntos</th>
                  <th scope="col" className="py-4 px-4 text-right">OMW%</th>
                  <th scope="col" className="py-4 px-4 w-12"><span className="sr-only">Perfil</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filas.map((f) => <FilaDesktop key={f.jugador.id} fila={f} h={h} total={eventosTerminados} />)}
              </tbody>
            </table>
          </div>

          {/* Mobile */}
          <div className="md:hidden flex flex-col gap-space-xs">
            {filas.map((f) => (
              <Link key={f.jugador.id} to={`/jugadores/${f.jugador.id}`}
                className={`flex items-center justify-between gap-space-sm bg-surface-container-low p-space-sm border-l-[3px] ${f.posicion <= 3 ? h.borde : 'border-transparent'}`}>
                <div className="flex items-center gap-space-sm min-w-0">
                  <span className={`w-9 h-9 shrink-0 flex items-center justify-center bg-surface-container-lowest font-headline-sm text-headline-sm ${f.posicion === 1 ? 'text-secondary' : 'text-on-surface-variant'}`}>
                    {f.posicion}
                  </span>
                  <div className="flex flex-col min-w-0">
                    <span className="font-title-md text-title-md text-on-surface truncate">{f.jugador.nombre}</span>
                    <span className="font-body-sm text-body-sm text-outline">
                      {f.eventosJugados}{eventosTerminados ? ` / ${eventosTerminados}` : ''} eventos · OMW {porcentaje(f.promedioOponente)}
                    </span>
                  </div>
                </div>
                <span className="flex items-baseline gap-1 shrink-0 datos">
                  <span className={`font-headline-md text-headline-md font-bold ${h.texto}`}>{f.total}</span>
                  <span className="font-label-sm text-label-sm text-outline uppercase">pts</span>
                </span>
              </Link>
            ))}
          </div>
        </>
      )}

      <p className="flex items-start gap-2 font-body-sm text-body-sm text-outline">
        <Icono nombre="info" className="text-[14px] mt-0.5" />
        Solo cuentan los eventos terminados de la tienda. Desempate: promedio de oponente › cara a cara › mejor puesto.
      </p>
    </div>
  )
}

function FilaDesktop({ fila, h, total }: { fila: FilaTabla; h: Heraldica; total: number | undefined }) {
  const podio = fila.posicion <= 3
  return (
    <tr className="relative bg-surface-container-lowest hover:bg-surface-container transition-colors group">
      <td className={`py-4 px-4 text-center font-headline-sm text-headline-sm ${fila.posicion === 1 ? 'text-secondary' : 'text-on-surface-variant'}`}>
        <span className="inline-flex items-center gap-1">
          {romano(fila.posicion)}
          {fila.posicion === 1 && <Icono nombre="workspace_premium" className="text-[16px]" />}
        </span>
      </td>
      <td className="py-4 px-4">
        <div className={`flex items-center gap-3 border-l-2 pl-3 ${podio ? h.borde : 'border-surface-container-highest'}`}>
          <span aria-hidden="true" className="w-8 h-8 shrink-0 bg-surface-container-high flex items-center justify-center font-serif text-title-md text-secondary">
            {inicial(fila.jugador.nombre)}
          </span>
          <Link to={`/jugadores/${fila.jugador.id}`} className="font-title-md text-title-md text-on-surface group-hover:text-primary transition-colors after:absolute after:inset-0">
            {fila.jugador.nombre}
          </Link>
        </div>
      </td>
      <td className="py-4 px-4 text-center">
        <span className="px-2 py-0.5 bg-surface-container font-label-md text-label-md text-on-surface datos">
          {fila.eventosJugados}{total ? ` / ${total}` : ''}
        </span>
      </td>
      <td className={`py-4 px-4 text-right font-title-md text-title-md font-bold datos ${h.fondoSuave} ${podio ? h.texto : 'text-on-surface'}`}>
        {fila.total}
      </td>
      <td className="py-4 px-4 text-right font-body-md text-body-md text-on-surface-variant datos">{porcentaje(fila.promedioOponente)}</td>
      <td className="py-4 px-4 text-right">
        <Icono nombre="chevron_right" className="text-outline group-hover:text-primary text-[18px]" />
      </td>
    </tr>
  )
}

function EventosDeTienda({ tienda, eventos, h }: { tienda: Tienda; eventos: Evento[]; h: Heraldica }) {
  return (
    <div className="flex flex-col gap-space-md">
      <div>
        <span className={`font-label-sm text-label-sm uppercase tracking-widest ${h.texto}`}>Calendario</span>
        <h2 className="font-headline-md text-headline-md text-on-surface">Eventos en {tienda.nombre}</h2>
      </div>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-xs md:gap-3">
        {eventos.map((f) => {
          const contenido = (
            <>
              <div className="flex items-center justify-between">
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Semana {f.semana}</span>
                <EstadoEvento estado={f.estado} />
              </div>
              <span className="font-title-md text-title-md text-on-surface capitalize">{diaCorto(f.dia) || 'Sin día'}</span>
            </>
          )
          const clase = `flex flex-col gap-2 bg-surface-container-low p-space-md border-t-2 ${f.estado === 'NO_JUGADA' ? 'border-surface-container-highest opacity-70' : h.borde}`
          return (
            <li key={f.id}>
              {f.estado === 'NO_JUGADA' ? (
                <div className={clase}>{contenido}</div>
              ) : (
                <Link to={f.estado === 'EN_CURSO' ? '/en-vivo' : `/eventos/${f.id}`} className={`${clase} hover:bg-surface-container transition-colors`}>
                  {contenido}
                </Link>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
