// Una ronda del suizo: el tiempo, las mesas (tocando una se carga el resultado) y las posiciones (tocando a uno, deja el torneo).

import { useState } from 'react'
import { useDrop, useGenerarRonda, useTerminarEvento } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { textoRecord } from '../../torneo/evento'
import { BOTON_PELIGRO, BOTON_PRINCIPAL, SUBTITULO } from '../../ui/clases'
import { CampoBusqueda, Pestanas } from '../../ui/filtros'
import { coincide } from '../../ui/formato'
import { LasMesas } from './LasMesas'
import { Falla } from './piezas'
import { Tiempo } from './Tiempo'

export function Ronda({ datos, alCorte }: { datos: Rondas; alCorte?: () => void }) {
  const { evento, rondas, siguiente } = datos
  const generar = useGenerarRonda(evento.id)
  const terminar = useTerminarEvento(evento.id)
  const [ver, setVer] = useState<'mesas' | 'posiciones'>('mesas')
  const [buscar, setBuscar] = useState('')
  const ultima = rondas.at(-1)
  if (!ultima) { // empezó pero no se llegó a armar la primera
    return (
      <div className="flex flex-col items-start gap-3">
        <button type="button" disabled={generar.isPending} onClick={() => generar.mutate(undefined)} className={BOTON_PRINCIPAL}>Armar la ronda 1</button>
        <Falla error={generar.error} />
      </div>
    )
  }
  const conRival = ultima.mesas.filter((m) => m.b)
  return (
    <>
      <Tiempo datos={datos} titulo={`Ronda ${ultima.etiqueta} de ${evento.rondasSuizas}`} van={conRival.filter((m) => !m.enJuego).length} total={conRival.length}>
        <strong className="text-[15px] font-semibold">{alCorte || siguiente === 'TERMINAR' ? 'Se jugaron todas las rondas.' : 'Ya están todos los resultados.'}</strong>
        {alCorte ? <button type="button" onClick={alCorte} className={BOTON_PRINCIPAL}>Armar el corte final</button>
          : siguiente === 'TERMINAR' ? <button type="button" disabled={terminar.isPending} onClick={() => terminar.mutate(false)} className={BOTON_PRINCIPAL}>Terminar el evento</button>
            : <button type="button" disabled={generar.isPending} onClick={() => generar.mutate(undefined)} className={BOTON_PRINCIPAL}>Armar la ronda {ultima.ronda + 1}</button>}
        <Falla error={generar.error ?? terminar.error} />
      </Tiempo>
      <div className="lg:hidden">
        <Pestanas etiqueta="Qué ver" valor={ver} elegir={setVer} opciones={[{ valor: 'mesas', texto: 'Mesas' }, { valor: 'posiciones', texto: 'Posiciones' }]} />
      </div>
      <CampoBusqueda etiqueta="Buscar mesa o jugador" texto="Mesa o jugador" valor={buscar} cambiar={setBuscar} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,999fr)_minmax(0,445fr)] gap-9 lg:gap-14 items-start">
        <section aria-label="Mesas" className={`flex flex-col gap-3.5 ${ver === 'mesas' ? '' : 'max-lg:hidden'}`}>
          <h2 className={`${SUBTITULO} max-lg:hidden`}>Mesas</h2>
          <LasMesas key={ultima.ronda} datos={datos} buscar={buscar} />
        </section>
        <section aria-label="Posiciones" className={`flex flex-col gap-3.5 ${ver === 'posiciones' ? '' : 'max-lg:hidden'}`}>
          <h2 className={`${SUBTITULO} max-lg:hidden`}>Posiciones</h2>
          <Posiciones datos={datos} buscar={buscar} />
        </section>
      </div>
    </>
  )
}

function Posiciones({ datos, buscar }: { datos: Rondas; buscar: string }) {
  const drop = useDrop(datos.evento.id)
  const [abierto, setAbierto] = useState<number | null>(null)
  const jugadores = datos.jugadores.filter((j) => coincide(buscar, j.nombre))
  if (!jugadores.length) return <p className="text-[15px] leading-[22px] text-on-surface-variant">No hay nadie con ese nombre.</p>
  return (
    <ol aria-label="Posiciones" className="border-b border-surface-container-highest">
      {jugadores.map((j) => {
        const dejo = j.dropEnRonda !== null
        return (
          <li key={j.inscripcionId} className="border-t border-surface-container-highest">
            <button type="button" aria-expanded={abierto === j.inscripcionId} onClick={() => setAbierto(abierto === j.inscripcionId ? null : j.inscripcionId)}
              className="w-full flex items-center gap-2 min-h-13 text-left hover:bg-surface-container-low">
              <span className="flex-none w-9 text-[15px] text-outline">{j.posicion}.º</span>
              <span className={`flex-1 min-w-0 truncate text-[15px] font-semibold ${dejo ? 'text-outline' : ''}`}>{j.nombre}{dejo && ' (dejó)'}</span>
              <span className="text-[13px] text-outline datos">{textoRecord(j)}</span>
              <strong className="w-11 text-right text-[15px] datos">{j.puntos}</strong>
            </button>
            {abierto === j.inscripcionId && (
              <div className="pb-3 flex flex-col gap-2">
                <button type="button" disabled={drop.isPending} className={BOTON_PELIGRO}
                  onClick={() => drop.mutate({ inscripcionId: j.inscripcionId, drop: !dejo }, { onSuccess: () => setAbierto(null) })}>
                  {dejo ? 'Vuelve a jugar' : 'Deja el torneo'}
                </button>
                <Falla error={drop.error} />
              </div>
            )}
          </li>
        )
      })}
    </ol>
  )
}
