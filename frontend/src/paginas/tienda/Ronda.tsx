// Una ronda del suizo: el tiempo, las mesas (tocando una se carga el resultado) y las posiciones (tocando a uno, deja el torneo).

import { useState } from 'react'
import { useDrop, useGenerarRonda, useResultadoJuez, useTerminarEvento } from '../../api/consultas'
import type { MesaRonda, RondaPanel, Rondas } from '../../api/tipos'
import { useReloj } from '../../componentes/evento/reloj'
import { paraGanar, textoRecord } from '../../torneo/evento'
import { BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara, SUBTITULO } from '../../ui/clases'
import { Chip, Pestanas } from '../../ui/filtros'
import { Corona, Falla } from './piezas'
import { Tiempo } from './Tiempo'

export function Ronda({ datos, alCorte }: { datos: Rondas; alCorte?: () => void }) {
  const { evento, rondas, siguiente } = datos
  const generar = useGenerarRonda(evento.id)
  const terminar = useTerminarEvento(evento.id)
  const [ver, setVer] = useState<'mesas' | 'posiciones'>('mesas')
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
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,999fr)_minmax(0,445fr)] gap-9 lg:gap-14 items-start">
        <section aria-label="Mesas" className={`flex flex-col gap-3.5 ${ver === 'mesas' ? '' : 'max-lg:hidden'}`}>
          <h2 className={`${SUBTITULO} max-lg:hidden`}>Mesas</h2>
          <LasMesas key={ultima.ronda} datos={datos} />
        </section>
        <section aria-label="Posiciones" className={`flex flex-col gap-3.5 ${ver === 'posiciones' ? '' : 'max-lg:hidden'}`}>
          <h2 className={`${SUBTITULO} max-lg:hidden`}>Posiciones</h2>
          <Posiciones datos={datos} />
        </section>
      </div>
    </>
  )
}

function LasMesas({ datos }: { datos: Rondas }) {
  const { rondas } = datos
  const [vista, setVista] = useState(rondas.length - 1)
  const [abierta, setAbierta] = useState<number | null>(null)
  const ronda = rondas[vista]
  return (
    <>
      {rondas.length > 1 && (
        <div role="group" aria-label="Ronda" className="flex flex-wrap gap-1">
          {rondas.map((r, i) => <Chip key={r.ronda} activo={i === vista} elegir={() => { setVista(i); setAbierta(null) }}>{`Ronda ${r.etiqueta}`}</Chip>)}
        </div>
      )}
      <ul aria-label={`Mesas de la ronda ${ronda.etiqueta}`} className="flex flex-col gap-1">
        {ronda.mesas.map((m) => (
          <Mesa key={m.partidoId} datos={datos} ronda={ronda} mesa={m} abierta={abierta === m.partidoId}
            abrir={() => setAbierta(abierta === m.partidoId ? null : m.partidoId)} />
        ))}
      </ul>
    </>
  )
}

function Mesa({ datos, ronda, mesa: m, abierta, abrir }: { datos: Rondas; ronda: RondaPanel; mesa: MesaRonda; abierta: boolean; abrir: () => void }) {
  const { evento, rondas, reloj } = datos
  const resultado = useResultadoJuez(evento.id)
  const fase = useReloj(reloj)?.fase ?? (evento.pideLista && evento.verMazo ? 'mazo' : 'partida')
  const porEmpezar = ronda === rondas.at(-1) && fase === 'mazo'
  const gana = paraGanar(evento, ronda.ronda)
  const estado = !m.b ? 'Suma 3 puntos' : m.enJuego ? (porEmpezar ? 'Por empezar' : 'Falta el resultado') : m.ganadorId === null ? 'Empate' : ''
  const nombre = (j: { id: number; nombre: string }) => (
    <span className={`flex items-center gap-1.5 text-[15px] leading-[22px] font-semibold ${!m.b || m.ganadorId === null ? '' : m.ganadorId === j.id ? 'text-primary' : 'text-outline'}`}>
      <span className="min-w-0 truncate">{j.nombre}</span>{m.b && m.ganadorId === j.id && <Corona />}
    </span>
  )
  const fila = (
    <>
      <span className="flex-none w-7 font-headline-sm text-[22px] text-outline lining-nums">{m.mesa}</span>
      <span className="flex-1 min-w-0">{nombre(m.a)}{m.b ? nombre(m.b) : <span className="block text-[15px] leading-[22px] text-outline">Libre</span>}</span>
      <span className={`flex-none text-sm ${m.enJuego ? 'text-on-surface-variant' : 'text-outline'}`}>{estado}</span>
    </>
  )
  const CLASE = 'w-full flex items-center gap-3 min-h-16 px-3.5 md:px-4 py-2 text-left'
  if (!m.b) return <li className={`${CLASE} bg-surface-container-low`}>{fila}</li>
  const cargar = (texto: string, games: [number, number]) => (
    <button type="button" disabled={resultado.isPending} className={`${BOTON_SECUNDARIO} md:flex-1`}
      onClick={() => resultado.mutate({ partidoId: m.partidoId!, games }, { onSuccess: abrir })}>{texto}</button>
  )
  return (
    <li className={filaClara(abierta)}>
      <button type="button" aria-expanded={abierta} onClick={abrir} className={CLASE}>{fila}</button>
      {abierta && (
        <div role="group" aria-label="Resultado" className="flex flex-col md:flex-row gap-1 px-3.5 md:px-4 pb-3.5">
          {cargar(`Ganó ${m.a.nombre}`, [gana, 0])}
          {cargar('Empate', gana === 1 ? [0, 0] : [1, 1])}
          {cargar(`Ganó ${m.b.nombre}`, [0, gana])}
          <Falla error={resultado.error} />
        </div>
      )}
    </li>
  )
}

function Posiciones({ datos }: { datos: Rondas }) {
  const drop = useDrop(datos.evento.id)
  const [abierto, setAbierto] = useState<number | null>(null)
  return (
    <ol aria-label="Posiciones" className="border-b border-surface-container-highest">
      {datos.jugadores.map((j) => {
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
