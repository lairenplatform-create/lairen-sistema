// Las mesas de cada ronda: tocando una se carga el resultado. Las usan la tienda y el juez.

import { useState } from 'react'
import { Link } from 'react-router'
import { useResultadoJuez } from '../../api/consultas'
import type { MesaRonda, RondaPanel, Rondas } from '../../api/tipos'
import { useReloj } from '../../componentes/evento/reloj'
import { esDelTop, paraGanar } from '../../torneo/evento'
import { BOTON_SECUNDARIO, ENLACE, filaClara } from '../../ui/clases'
import { Chip } from '../../ui/filtros'
import { Corona, Falla } from './piezas'

const DEL_JUEZ = 'flex-1 basis-[90px] min-h-12 px-2 py-1.5 bg-surface-container-high text-on-surface text-sm leading-[18px] font-semibold hover:bg-surface-container-highest disabled:opacity-50'
const nombreRonda = (r: RondaPanel) => (esDelTop(r) ? r.etiqueta : `Ronda ${r.etiqueta}`)

/** `delJuez`: primero las que faltan, con el mazo y las sanciones de cada uno, y también las del top. */
export function LasMesas({ datos, delJuez = false, buscar = '' }: { datos: Rondas; delJuez?: boolean; buscar?: string }) {
  const { rondas } = datos
  const [vista, setVista] = useState(rondas.length - 1)
  const [abierta, setAbierta] = useState<number | null>(null)
  const ronda = rondas[vista]
  const q = buscar.trim().toLowerCase()
  const mesas = ronda.mesas.filter((m) => !q || String(m.mesa) === q || `mesa ${m.mesa}` === q || `${m.a.nombre} ${m.b?.nombre ?? ''}`.toLowerCase().includes(q))
  if (delJuez) mesas.sort((a, b) => Number(!!b.b && b.enJuego) - Number(!!a.b && a.enJuego))
  return (
    <>
      {rondas.length > 1 && (
        <div role="group" aria-label="Ronda" className="flex flex-wrap gap-1">
          {rondas.map((r, i) => <Chip key={r.ronda} activo={i === vista} elegir={() => { setVista(i); setAbierta(null) }}>{nombreRonda(r)}</Chip>)}
        </div>
      )}
      {!mesas.length && <p className="text-[15px] leading-[22px] text-on-surface-variant">Ninguna mesa con ese nombre o número.</p>}
      <ul aria-label={esDelTop(ronda) ? ronda.etiqueta : `Mesas de la ronda ${ronda.etiqueta}`} className="flex flex-col gap-1">
        {mesas.map((m) => (
          <Mesa key={m.partidoId} datos={datos} delJuez={delJuez} ronda={ronda} mesa={m} abierta={abierta === m.partidoId}
            abrir={() => setAbierta(abierta === m.partidoId ? null : m.partidoId)} />
        ))}
      </ul>
    </>
  )
}

function Mesa({ datos, delJuez, ronda, mesa: m, abierta, abrir }: { datos: Rondas; delJuez: boolean; ronda: RondaPanel; mesa: MesaRonda; abierta: boolean; abrir: () => void }) {
  const { evento, rondas, reloj } = datos
  const resultado = useResultadoJuez(evento.id)
  const fase = useReloj(reloj)?.fase ?? (evento.pideLista && evento.verMazo ? 'mazo' : 'partida')
  const porEmpezar = ronda === rondas.at(-1) && fase === 'mazo'
  const gana = paraGanar(evento, ronda.ronda)
  const top = esDelTop(ronda)
  const cerrada = top && ronda !== rondas.at(-1) // el que ganó ya pasó a la siguiente
  const estado = !m.b ? (top ? 'Pasa directo' : 'Suma 3 puntos') : m.enJuego ? (porEmpezar ? 'Por empezar' : 'Falta el resultado') : m.ganadorId === null ? 'Empate' : ''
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
  const mazoDe = (j: { id: number; nombre: string }) => {
    const inscripcion = datos.jugadores.find((x) => x.jugadorId === j.id)?.inscripcionId
    return inscripcion && <Link to={`jugadores/${inscripcion}`} className={`${ENLACE} inline-flex items-center`}>Mazo y sanciones de {j.nombre}</Link>
  }
  const CLASE = 'w-full flex items-center gap-3 min-h-16 px-3.5 md:px-4 py-2 text-left'
  if (!m.b) return <li className={`${CLASE} bg-surface-container-low`}>{fila}</li>
  const cargar = (texto: string, games: [number, number]) => (
    <button type="button" disabled={resultado.isPending} className={delJuez ? DEL_JUEZ : `${BOTON_SECUNDARIO} md:flex-1`}
      onClick={() => resultado.mutate({ partidoId: m.partidoId!, games }, { onSuccess: abrir })}>{texto}</button>
  )
  return (
    <li className={filaClara(abierta)}>
      <button type="button" aria-expanded={abierta} onClick={abrir} className={CLASE}>{fila}</button>
      {abierta && (
        <div className="flex flex-col gap-2 md:gap-3 px-3.5 md:px-4 pb-3.5">
          {!cerrada && (
            <div role="group" aria-label="Resultado" className={`flex ${delJuez ? 'flex-wrap' : 'flex-col md:flex-row'} gap-1`}>
              {cargar(`Ganó ${m.a.nombre}`, [gana, 0])}
              {!top && cargar('Empate', gana === 1 ? [0, 0] : [1, 1])}
              {cargar(`Ganó ${m.b.nombre}`, [0, gana])}
            </div>
          )}
          {delJuez && <div className="flex flex-col md:flex-row md:flex-wrap md:gap-x-6">{mazoDe(m.a)}{mazoDe(m.b)}</div>}
          <Falla error={resultado.error} />
        </div>
      )}
    </li>
  )
}
