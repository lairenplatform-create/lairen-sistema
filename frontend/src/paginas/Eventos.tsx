// Listado de eventos (/eventos), agrupados por día: los próximos (con los que se juegan ahora), los terminados
// y los míos. Los filtros quedan en la URL.

import { Link, useSearchParams } from 'react-router'
import { useEventos, useMisInscripciones, useTiendasActivas, useTiendasSeguidas } from '../api/consultas'
import type { Evento, MiInscripcion, TiendaDetalle, TipoEvento } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useTitulo } from '../layout/useTitulo'
import { miEstado, textoAnotados, TIPOS_EVENTO } from '../torneo/evento'
import { filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { CampoBusqueda, Chip, FiltroZona, Pestanas } from '../ui/filtros'
import { momentoArgentina, normalizar } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'

type Vista = 'proximos' | 'terminados' | 'mios'
const SELECT = 'h-12 min-w-0 flex-1 md:flex-none md:w-48 px-3 bg-surface-container-low text-on-surface font-body-md text-body-md'

export function Eventos() {
  useTitulo('Eventos')
  const [params, setParams] = useSearchParams()
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const eventos = useEventos()
  const { data: tiendas = [] } = useTiendasActivas()
  const { sigo } = useTiendasSeguidas()
  const { data: mias = [] } = useMisInscripciones({ enabled: esJugador })

  const de = (clave: string) => params.get(clave) ?? ''
  const cambiar = (clave: string, valor: string) => setParams((p) => {
    if (valor) p.set(clave, valor)
    else p.delete(clave)
    return p
  }, { replace: true, preventScrollReset: true })

  const vista = (esJugador && de('ver') === 'mios' ? 'mios' : de('ver') === 'terminados' ? 'terminados' : 'proximos') satisfies Vista
  const tiendaDe = (e: Evento) => tiendas.find((t) => t.id === e.tiendaId)
  const miaDe = (e: Evento) => mias.find((m) => m.evento.id === e.id)
  const hayLugar = (e: Evento) => e.estado === 'PROXIMA' && (e.cupo === null || (e.anotados ?? 0) < e.cupo)
  const enVista = (e: Evento) => vista === 'terminados' ? e.estado === 'TERMINADA' : e.estado !== 'TERMINADA' && (vista === 'proximos' || !!miaDe(e))

  const todos = (eventos.data ?? []).filter(enVista)
  if (vista !== 'terminados') todos.reverse() // el back los manda del más nuevo al más viejo
  const busca = normalizar(de('q').trim())
  const lista = todos.filter((e) =>
    (!busca || normalizar(`${e.nombre} ${e.tienda}`).includes(busca))
    && (!de('tipo') || e.tipo === de('tipo'))
    && (!de('formato') || e.formato === de('formato'))
    && (!de('zona') || tiendaDe(e)?.provincia === de('zona'))
    && (!de('lugar') || hayLugar(e)))
  // en "Mis eventos" todos son míos: no hace falta separarlos
  const seguidos = vista === 'mios' ? [] : lista.filter((e) => sigo(e.tiendaId))
  const resto = lista.filter((e) => !seguidos.includes(e))
  const formatos = [...new Set(todos.flatMap((e) => e.formato ?? []))].sort()
  const tipos = (Object.keys(TIPOS_EVENTO) as TipoEvento[]).filter((t) => todos.some((e) => e.tipo === t))

  return (
    <div className="contenedor py-space-xl flex flex-col gap-7">
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">Eventos</h1>
      <Pestanas<Vista> etiqueta="Qué eventos ver" valor={vista} elegir={(v) => cambiar('ver', v === 'proximos' ? '' : v)}
        opciones={[{ valor: 'proximos', texto: 'Próximos' }, { valor: 'terminados', texto: 'Terminados' },
          ...(esJugador ? [{ valor: 'mios' as const, texto: 'Mis eventos' }] : [])]} />

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <CampoBusqueda etiqueta="Buscar evento o tienda" texto="Evento o tienda" valor={de('q')} cambiar={(v) => cambiar('q', v)} className="basis-full md:basis-72 flex-1" />
          <select aria-label="Tipo de evento" value={de('tipo')} onChange={(e) => cambiar('tipo', e.target.value)} className={SELECT}>
            <option value="">Todos los tipos</option>
            {tipos.map((t) => <option key={t} value={t}>{TIPOS_EVENTO[t]}</option>)}
          </select>
          <select aria-label="Formato" value={de('formato')} onChange={(e) => cambiar('formato', e.target.value)} className={SELECT}>
            <option value="">Todos los formatos</option>
            {formatos.map((f) => <option key={f}>{f}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <FiltroZona zona={de('zona')} elegir={(z) => cambiar('zona', z)} />
          {vista !== 'terminados' && <Chip activo={!!de('lugar')} elegir={() => cambiar('lugar', de('lugar') ? '' : '1')}>Solo con lugar</Chip>}
        </div>
      </div>

      {eventos.isPending ? <Cargando texto="Cargando los eventos…" />
        : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
          : lista.length > 0 ? (
            <>
              {seguidos.length > 0 && (
                <section aria-labelledby="seguidos" className="flex flex-col gap-4">
                  <h2 id="seguidos" className="flex items-center gap-2 font-headline-md text-[28px] leading-8 font-semibold text-on-surface"><Icono nombre="star" relleno className="text-primary" />De las tiendas que seguís</h2>
                  <PorDia eventos={seguidos} tiendaDe={tiendaDe} miaDe={miaDe} />
                </section>
              )}
              {seguidos.length > 0 && resto.length > 0 && <h2 className="font-headline-md text-[28px] leading-8 font-semibold text-on-surface">Los demás</h2>}
              {resto.length > 0 && <PorDia eventos={resto} tiendaDe={tiendaDe} miaDe={miaDe} />}
            </>
          )
            : todos.length > 0 ? <Vacio titulo="No hay eventos con esos filtros" />
              : <Vacio titulo={vista === 'mios' ? 'No estás anotado en ningún evento' : 'Todavía no hay eventos cargados'} />}
    </div>
  )
}

function PorDia({ eventos, tiendaDe, miaDe }: {
  eventos: Evento[]
  tiendaDe: (e: Evento) => TiendaDetalle | undefined
  miaDe: (e: Evento) => MiInscripcion | undefined
}) {
  const dias = new Map<string, Evento[]>()
  for (const e of eventos) {
    const dia = e.inicio ? momentoArgentina(e.inicio).largo : 'Sin día'
    dias.set(dia, [...(dias.get(dia) ?? []), e])
  }
  return (
    <div className="flex flex-col gap-7">
      {[...dias].map(([dia, suyos]) => (
        <section key={dia} aria-label={dia} className="flex flex-col md:flex-row gap-x-6 gap-y-2">
          <h2 className="md:w-60 flex-none md:pt-3.5 font-headline-sm text-headline-sm font-semibold text-on-surface">{dia}</h2>
          <ul className="flex-1 min-w-0 flex flex-col gap-1">
            {suyos.map((e) => <li key={e.id}><Fila evento={e} tienda={tiendaDe(e)} mia={miaDe(e)} /></li>)}
          </ul>
        </section>
      ))}
    </div>
  )
}

function Fila({ evento: e, tienda, mia }: { evento: Evento; tienda: TiendaDetalle | undefined; mia: MiInscripcion | undefined }) {
  const lleno = e.estado === 'PROXIMA' && e.cupo !== null && (e.anotados ?? 0) >= e.cupo
  const estado = e.estado === 'EN_CURSO' ? 'Se juega ahora' : miEstado(mia) ?? (lleno ? 'Lleno, con espera' : null)
  return (
    <Link to={`/eventos/${e.id}`} className={`flex items-center gap-4 md:gap-5 p-4 md:px-5 transition-colors ${filaClara(!!mia)}`}>
      <span className="flex-none w-13 md:w-15 font-headline-sm text-[22px] md:text-2xl leading-none lining-nums datos">{e.inicio ? momentoArgentina(e.inicio).hora : '—'}</span>
      <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="hidden md:grid h-11 w-11" />
      <span className="flex-1 min-w-0 flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
        <span className="flex-[1_1_260px] min-w-0">
          <span className="block font-headline-sm text-headline-sm text-on-surface">{e.nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">
            {[e.tienda, tienda?.provincia].filter(Boolean).join(', ')}. {[TIPOS_EVENTO[e.tipo], e.formato].filter(Boolean).join(', ')}
          </span>
        </span>
        <span className="flex md:block justify-between gap-3 basis-full md:basis-44 md:text-right font-body-sm text-body-sm text-on-surface-variant">
          <span className="block">{textoAnotados(e)}</span>
          {estado && <span className={`block font-semibold ${mia || e.estado === 'EN_CURSO' ? 'text-primary' : 'text-on-surface'}`}>{estado}</span>}
        </span>
      </span>
    </Link>
  )
}
