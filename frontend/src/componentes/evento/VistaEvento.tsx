// Mesas (o las llaves, si hay top) y posiciones de un evento. En el detalle del evento van una al lado de la otra en
// la compu y en pestañas en el celular. En Mi partida, `partida` es la primera pestaña del celular y la columna
// izquierda de la compu.

import { useState, type ReactNode } from 'react'
import { useEventoAlSalirRonda, useMiCuenta, useRonda, useVivo } from '../../api/consultas'
import type { EventoDetalle } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { conVivo, esDelTop } from '../../torneo/evento'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Pestanas } from '../../ui/filtros'
import { Llaves } from './Llaves'
import { MesasEvento } from './MesasEvento'
import { StandingEvento } from './StandingEvento'
import { useReloj } from './reloj'

type Panel = 'partida' | 'mesas' | 'llaves' | 'posiciones'
const TITULO = 'pb-4 font-headline-md text-[28px] leading-8 font-semibold text-on-surface'

export function VistaEvento({ detalle, partida }: { detalle: EventoDetalle; partida?: ReactNode }) {
  const enCurso = detalle.evento.estado === 'EN_CURSO'
  const hayTop = detalle.rondas.some(esDelTop)
  const primero: Panel = hayTop ? 'llaves' : enCurso ? 'mesas' : 'posiciones'
  const [panel, setPanel] = useState<Panel>(partida ? 'partida' : primero)
  const [rondaElegida, setRondaElegida] = useState<number | null>(null)
  const vivo = useVivo(detalle.evento.id, { enabled: enCurso }).data
  const viendoMazos = useReloj(vivo?.reloj ?? null)?.fase === 'mazo'
  const yo = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId

  useEventoAlSalirRonda(detalle, vivo)

  const rondas = conVivo(detalle.rondas, vivo)
  const actual = rondas.at(-1)
  const vivas = actual?.ronda === vivo?.ronda ? vivo?.mesas : undefined
  const elegida = rondas.find((r) => r.ronda === rondaElegida) ?? actual
  // las rondas que ya pasaron vienen sin partidos: se piden recién cuando se eligen
  const pasada = useRonda(detalle.evento.id, elegida?.partidos.length === 0 ? elegida.ronda : undefined)
  const ronda = elegida && { ...elegida, partidos: elegida.partidos.length ? elegida.partidos : pasada.data ?? [] }

  if (detalle.standing.length === 0 && detalle.rondas.length === 0) {
    return partida ?? <Vacio titulo="Todavía no hay emparejamientos">Cuando empiece la primera ronda, las posiciones y las mesas aparecen acá.</Vacio>
  }

  const opciones: { valor: Panel; texto: string }[] = [
    ...(hayTop ? [{ valor: 'llaves' as const, texto: 'Llaves' }] : []),
    ...(hayTop && partida ? [] : [{ valor: 'mesas' as const, texto: 'Mesas' }]),
    { valor: 'posiciones', texto: 'Posiciones' }]
  const enCompu = panel === 'partida' ? primero : panel
  const clase = (p: Panel) => (panel === p ? '' : !partida || p === enCompu ? 'hidden lg:block' : 'hidden')
  const titulo = `${TITULO} ${partida ? 'sr-only' : 'max-lg:sr-only'}`
  const tablas = (
    <>
      {hayTop && (
        <section aria-label="Top" className={`min-w-0 ${clase('llaves')} ${partida ? '' : 'lg:col-span-2'}`}>
          <h2 className={titulo}>Top</h2>
          <Llaves rondas={rondas} yo={yo} />
        </section>
      )}
      {!(hayTop && partida) && (
        <section aria-label="Mesas" className={`min-w-0 ${clase('mesas')}`}>
          <h2 className={titulo}>Mesas</h2>
          {ronda ? <MesasEvento rondas={rondas} elegida={ronda} elegir={setRondaElegida} yo={yo}
            vivas={elegida === actual ? vivas : undefined} viendoMazos={elegida === actual && viendoMazos}
            espera={ronda.partidos.length ? undefined : pasada.isError ? <MensajeError error={pasada.error} reintentar={() => void pasada.refetch()} /> : <Cargando texto="Cargando la ronda…" />} />
            : <Vacio titulo="Sin mesas todavía" />}
        </section>
      )}
      <section aria-label="Posiciones" className={`min-w-0 ${clase('posiciones')}`}>
        <h2 className={titulo}>Posiciones</h2>
        {enCurso && <p className="pb-3 text-[15px] leading-[22px] text-on-surface-variant">{cuandoCambian(detalle)}</p>}
        <StandingEvento standing={detalle.standing} enCurso={enCurso} yo={yo} />
      </section>
    </>
  )
  if (partida) {
    return (
      <div className={`grid grid-cols-1 items-start gap-4 lg:gap-12 ${hayTop ? 'lg:grid-cols-[minmax(0,446px)_1fr]' : 'lg:grid-cols-[1fr_minmax(0,550px)]'}`}>
        <div className="lg:hidden">
          <Pestanas<Panel> etiqueta="Qué ver" valor={panel} elegir={setPanel} opciones={[{ valor: 'partida', texto: 'Mi partida' }, ...opciones]} />
        </div>
        <div className={`min-w-0 ${panel === 'partida' ? '' : 'hidden lg:block'}`}>{partida}</div>
        <div className={`min-w-0 flex flex-col gap-4.5 ${panel === 'partida' ? 'max-lg:hidden' : ''}`}>
          <div className="hidden lg:block"><Pestanas<Panel> etiqueta="Qué ver del evento" valor={enCompu} elegir={setPanel} opciones={opciones} /></div>
          {tablas}
        </div>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-5">
      <div className="lg:hidden"><Pestanas<Panel> etiqueta="Qué ver del evento" valor={panel} elegir={setPanel} opciones={opciones} /></div>
      <div className="grid grid-cols-1 items-start gap-y-12 gap-x-14 lg:grid-cols-2">{tablas}</div>
    </div>
  )
}

/** "Con 2 rondas terminadas. Cambian cuando cierra la ronda 3.", o cómo quedaron si ya empezó el top. */
function cuandoCambian({ evento, rondas }: EventoDetalle) {
  const suizas = rondas.filter((r) => !esDelTop(r))
  if (suizas.length < rondas.length) return `Así quedaron las ${suizas.length} rondas. Los ${evento.topCut} primeros entraron al top.`
  const cerradas = suizas.filter((r) => r.partidos.every((p) => p.resultado !== 'EN_JUEGO')).length
  const cuantas = cerradas === 1 ? 'Con 1 ronda terminada.' : `Con ${cerradas} rondas terminadas.`
  return `${cerradas ? `${cuantas} ` : ''}${cerradas < suizas.length ? `Cambian cuando cierra la ronda ${suizas.length}.` : ''}`
}
