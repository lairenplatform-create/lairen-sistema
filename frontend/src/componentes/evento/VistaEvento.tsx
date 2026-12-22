// Posiciones, mesas y, si hay top, las llaves de un evento. En la compu van una al lado de la otra; en el celular
// (y siempre si es `angosta`), en pestañas. Se usa en En vivo, en el detalle del evento y en Mi partida.

import { useState } from 'react'
import { useMiCuenta, useVivo } from '../../api/consultas'
import type { EventoDetalle } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { crucesDe, esDelTop } from '../../torneo/evento'
import { Vacio } from '../../ui/Estados'
import { Pestanas } from '../../ui/filtros'
import { Llaves } from './Llaves'
import { MesasEvento } from './MesasEvento'
import { StandingEvento } from './StandingEvento'

type Panel = 'mesas' | 'llaves' | 'posiciones'
const TITULO = 'pb-4 font-headline-md text-[28px] leading-8 font-semibold text-on-surface'

export function VistaEvento({ detalle, angosta = false }: { detalle: EventoDetalle; angosta?: boolean }) {
  const enCurso = detalle.evento.estado === 'EN_CURSO'
  const hayTop = detalle.rondas.some(esDelTop)
  const [panel, setPanel] = useState<Panel>(hayTop ? 'llaves' : enCurso ? 'mesas' : 'posiciones')
  const [rondaElegida, setRondaElegida] = useState<number | null>(null)
  const vivas = useVivo(detalle.evento.id, { enabled: enCurso }).data?.mesas
  const yo = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId

  const actual = detalle.rondas.at(-1)
  const ronda = detalle.rondas.find((r) => r.ronda === rondaElegida) ?? actual

  if (detalle.standing.length === 0 && detalle.rondas.length === 0) {
    return <Vacio titulo="Todavía no hay emparejamientos">Cuando empiece la primera ronda, las posiciones y las mesas aparecen acá.</Vacio>
  }

  const clase = (p: Panel, extra = '') => `min-w-0 ${extra} ${panel === p ? '' : angosta ? 'hidden' : 'hidden lg:block'}`
  const titulo = `${TITULO} ${angosta ? 'sr-only' : 'max-lg:sr-only'}`
  return (
    <div className="flex flex-col gap-5">
      <div className={angosta ? '' : 'lg:hidden'}>
        <Pestanas<Panel> etiqueta="Qué ver del evento" valor={panel} elegir={setPanel} opciones={[
          ...(hayTop ? [{ valor: 'llaves' as const, texto: 'Llaves' }] : []),
          { valor: 'mesas', texto: 'Mesas' }, { valor: 'posiciones', texto: 'Posiciones' }]} />
      </div>
      <div className={`grid grid-cols-1 items-start gap-y-12 gap-x-14 ${angosta ? '' : 'lg:grid-cols-2'}`}>
        {hayTop && (
          <section aria-label="Top" className={clase('llaves', angosta ? '' : 'lg:col-span-2')}>
            <h2 className={titulo}>Top</h2>
            <Llaves rondas={detalle.rondas} yo={yo} />
          </section>
        )}
        <section aria-label="Mesas" className={clase('mesas')}>
          <h2 className={titulo}>Mesas</h2>
          {ronda ? <MesasEvento rondas={detalle.rondas} elegida={ronda} elegir={setRondaElegida} vivas={ronda === actual ? vivas : undefined} yo={yo} />
            : <Vacio titulo="Sin mesas todavía" />}
        </section>
        <section aria-label="Posiciones" className={clase('posiciones')}>
          <h2 className={titulo}>Posiciones</h2>
          <StandingEvento standing={detalle.standing} cruces={crucesDe(actual)} enCurso={enCurso} yo={yo} />
        </section>
      </div>
    </div>
  )
}
