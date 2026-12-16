// Standing y mesas de un evento. En desktop van uno al lado del otro; en mobile, con las pestañas
// "Standing" / "Mesas". Se usa en En vivo y en el detalle de evento.

import { useState } from 'react'
import type { EventoDetalle } from '../../api/tipos'
import { crucesDe, nombreRonda } from '../../torneo/evento'
import { Vacio } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { MesasEvento } from './MesasEvento'
import { StandingEvento } from './StandingEvento'
import { VidasEnVivo } from './VidasEnVivo'

type Panel = 'standing' | 'mesas'

export function VistaEvento({ detalle }: { detalle: EventoDetalle }) {
  const enCurso = detalle.evento.estado === 'EN_CURSO'
  const [panel, setPanel] = useState<Panel>('standing')
  const [rondaElegida, setRondaElegida] = useState<number | null>(null)

  const actual = detalle.rondas.at(-1)
  const ronda = detalle.rondas.find((r) => r.ronda === rondaElegida) ?? actual
  const cruces = crucesDe(actual)

  if (detalle.standing.length === 0 && detalle.rondas.length === 0) {
    return (
      <Vacio titulo="Todavía no hay emparejamientos">
        Cuando empiece la primera ronda, el standing y las mesas aparecen acá.
      </Vacio>
    )
  }

  const pestana = (id: Panel, icono: string, texto: string) => (
    <button type="button" role="tab" aria-selected={panel === id} onClick={() => setPanel(id)}
      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2.5 font-label-md text-label-md uppercase tracking-wider transition-colors ${
        panel === id ? 'bg-primary-container text-on-primary shadow-brasa' : 'text-on-surface-variant hover:text-on-surface'
      }`}>
      <Icono nombre={icono} className="text-[18px]" /> {texto}
    </button>
  )

  return (
    <div className="flex flex-col gap-space-md">
      {enCurso && <VidasEnVivo eventoId={detalle.evento.id} />}
      <div role="tablist" aria-label="Ver" className="lg:hidden flex gap-1 bg-surface-container-low p-1">
        {pestana('standing', 'format_list_numbered', enCurso ? 'Standing provisorio' : 'Standing')}
        {pestana('mesas', 'swords', 'Mesas')}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-lg items-start">
        <section aria-label="Standing" className={`lg:col-span-7 ${panel === 'standing' ? '' : 'hidden lg:block'}`}>
          <h2 className="hidden lg:flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface mb-space-sm">
            <Icono nombre="format_list_numbered" className="text-secondary" />
            {enCurso ? 'Standing provisorio' : 'Standing'}
          </h2>
          <StandingEvento
            standing={detalle.standing}
            cruces={cruces}
            enCurso={enCurso}
            premios={detalle.premios}
            titulo={`${detalle.standing.length} jugadores${actual ? ` · ${nombreRonda(actual.etiqueta)}` : ''}`}
          />
        </section>

        <section aria-label="Mesas" className={`lg:col-span-5 ${panel === 'mesas' ? '' : 'hidden lg:block'}`}>
          <h2 className="hidden lg:flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface mb-space-sm">
            <Icono nombre="swords" className="text-secondary" />
            Mesas y partidos
          </h2>
          {ronda ? (
            <MesasEvento rondas={detalle.rondas} elegida={ronda} elegir={setRondaElegida} standing={detalle.standing} />
          ) : (
            <Vacio titulo="Sin mesas todavía" />
          )}
        </section>
      </div>
    </div>
  )
}
