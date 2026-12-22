// En vivo: el evento que se está jugando, con sus mesas, sus posiciones y el reloj de la ronda. Si hay más de uno,
// arriba se elige cuál ver. Las vidas se actualizan cada 3 segundos y el resto cada minuto.

import { Link, useSearchParams } from 'react-router'
import { useEvento, useEventos, useEventosEnCurso, useTiendasActivas, useVivo } from '../api/consultas'
import type { Evento } from '../api/tipos'
import { RelojRonda } from '../componentes/evento/RelojRonda'
import { VistaEvento } from '../componentes/evento/VistaEvento'
import { useTitulo } from '../layout/useTitulo'
import { nombreRonda } from '../torneo/evento'
import { BOTON_PRINCIPAL, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'

export function EnVivo() {
  useTitulo('En vivo')
  const [params, setParams] = useSearchParams()
  const enCurso = useEventosEnCurso()
  const evento = enCurso.data?.find((f) => f.id === Number(params.get('evento'))) ?? enCurso.data?.[0]
  const detalle = useEvento(evento?.id, { enVivo: true })

  if (enCurso.isPending) return <Cargando texto="Buscando eventos en curso…" />
  if (enCurso.isError) return <section className="contenedor py-space-xl"><MensajeError error={enCurso.error} reintentar={() => void enCurso.refetch()} /></section>
  if (!evento) return <SinEventoEnCurso />
  const actual = detalle.data?.rondas.at(-1)

  return (
    <div className="contenedor py-space-xl flex flex-col gap-space-xl">
      <h1 className="flex items-center gap-4 font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">
        <span aria-hidden="true" className="w-3 h-3 rounded-full bg-primary shadow-brasa animate-pulse" />En vivo
      </h1>
      {enCurso.data.length > 1 && (
        <ul aria-label="Eventos en curso" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {enCurso.data.map((e) => (
            <li key={e.id}>
              <button type="button" aria-pressed={e.id === evento.id} onClick={() => setParams({ evento: String(e.id) }, { replace: true, preventScrollReset: true })}
                className={`w-full h-full p-4 text-left transition-colors ${e.id === evento.id ? 'bg-secondary-container' : filaClara(false)}`}>
                <span className="block font-headline-sm text-headline-sm">{e.nombre}</span>
                <span className="block font-body-sm text-body-sm text-on-surface-variant">{e.tienda}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Cabecera evento={evento} detalle={[detalle.data && `${detalle.data.standing.length} jugadores`, actual && nombreRonda(actual.etiqueta)].filter(Boolean).join('. ')} />
      {detalle.isPending ? <Cargando texto="Cargando el evento…" />
        : detalle.isError || !detalle.data ? <MensajeError error={detalle.error} reintentar={() => void detalle.refetch()} />
          : <VistaEvento key={detalle.data.evento.id} detalle={detalle.data} />}
    </div>
  )
}

function Cabecera({ evento: e, detalle }: { evento: Evento; detalle: string }) {
  const tienda = useTiendasActivas().data?.find((t) => t.id === e.tiendaId)
  const reloj = useVivo(e.id).data?.reloj ?? null
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-12 w-12 md:h-16 md:w-16" />
        <div className="min-w-0">
          <h2 className="font-headline-md text-[26px] leading-8 md:text-[36px] md:leading-10 font-semibold text-balance text-on-surface">
            <Link to={`/eventos/${e.id}`} className="hover:underline">{e.nombre}</Link>
          </h2>
          <p className="text-on-surface-variant">{[e.tienda, tienda?.provincia].filter(Boolean).join(', ')}. {detalle}</p>
        </div>
      </div>
      <RelojRonda reloj={reloj} derecha />
    </header>
  )
}

function SinEventoEnCurso() {
  const { data: proximas } = useEventos({ estado: 'PROXIMA' })
  const proxima = proximas?.at(-1)
  const m = proxima?.inicio ? momentoArgentina(proxima.inicio) : null

  return (
    <section className="contenedor py-space-xl flex flex-col items-center gap-space-md">
      <Icono nombre="local_fire_department" className="text-[40px] text-outline-variant" />
      <Vacio titulo="No hay ningún evento en curso">
        {proxima && m
          ? `El próximo es el de ${proxima.tienda}: ${m.dia.toLowerCase()} ${m.evento} a las ${m.hora} hs.`
          : 'Cuando empiece un evento, el standing y las mesas se ven acá en vivo.'}
      </Vacio>
      <Link to="/eventos" className={BOTON_PRINCIPAL}>Ver eventos</Link>
    </section>
  )
}
