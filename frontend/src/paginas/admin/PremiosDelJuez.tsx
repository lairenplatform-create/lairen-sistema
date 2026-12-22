// B12: el juez suma premios propios con el evento en curso, aparte de los de la tienda: por rango de puestos o
// "aparte" (un sorteo), con el jugador que lo ganó. Solo saca los suyos (eso lo controla el back).

import { useState } from 'react'
import { usePremioJuez, useEvento } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { rangoPremio } from '../../torneo/evento'
import { BOTON_SECUNDARIO } from '../../ui/clases'
import { botonChico, claseCampo } from './estilos'
import { Tarjeta } from './piezas'

export function PremiosDelJuez({ id, jugadores, avisarError }: {
  id: number; jugadores: Rondas['jugadores']; avisarError: (e: unknown) => void
}) {
  const premios = useEvento(id).data?.premios ?? []
  const cambiar = usePremioJuez(id)
  const [aparte, setAparte] = useState(false)
  const [desde, setDesde] = useState(1)
  const [hasta, setHasta] = useState(1)
  const [jugadorId, setJugadorId] = useState('')
  const [descripcion, setDescripcion] = useState('')

  const sumar = () => cambiar.mutate({ sumar: aparte
    ? { desde: null, hasta: null, jugadorId: jugadorId ? Number(jugadorId) : null, descripcion }
    : { desde, hasta, jugadorId: null, descripcion } }, { onSuccess: () => setDescripcion(''), onError: avisarError })

  return (
    <Tarjeta titulo="Premios del juez" subtitulo="Se suman a los de la tienda. Solo sacás los que sumaste vos.">
      {premios.length > 0 && (
        <ul aria-label="Premios del evento" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest text-[15px]">
          {premios.map((p) => (
            <li key={p.id} className="flex items-center justify-between gap-space-sm py-1.5">
              <span className="text-on-surface">
                <span className="inline-block w-20 text-secondary">{p.desde === null ? 'Aparte' : rangoPremio({ desde: p.desde, hasta: p.hasta! })}</span>
                {p.descripcion}{p.jugador && <span className="text-outline"> · {p.jugador}</span>}
                <span className="text-outline font-body-sm text-body-sm"> · {p.delJuez ? 'del juez' : 'de la tienda'}</span>
              </span>
              {p.delJuez && (
                <button type="button" className={botonChico} disabled={cambiar.isPending} aria-label={`Sacar ${p.descripcion}`}
                  onClick={() => cambiar.mutate({ quitar: p.id }, { onError: avisarError })}>Sacar</button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form aria-label="Sumar un premio" className="flex flex-wrap items-center gap-space-sm"
        onSubmit={(e) => { e.preventDefault(); if (descripcion.trim()) sumar() }}>
        <select aria-label="Para quién" className={claseCampo('sm:max-w-48')} value={aparte ? 'aparte' : 'puesto'}
          onChange={(e) => setAparte(e.target.value === 'aparte')}>
          <option value="puesto">Por puesto</option>
          <option value="aparte">Aparte (sorteo)</option>
        </select>
        {aparte ? (
          <select aria-label="Ganador" className={claseCampo('sm:max-w-56')} value={jugadorId} onChange={(e) => setJugadorId(e.target.value)}>
            <option value="">Todavía no se dio</option>
            {jugadores.map((j) => <option key={j.jugadorId} value={j.jugadorId}>{j.nombre}</option>)}
          </select>
        ) : (
          <>
            <input type="number" min={1} max={256} value={desde} aria-label="Desde el puesto" className={claseCampo('max-w-20')}
              onChange={(e) => { const d = Math.max(1, Number(e.target.value)); setDesde(d); setHasta((h) => Math.max(d, h)) }} />
            <span className="text-outline">al</span>
            <input type="number" min={desde} max={256} value={hasta} aria-label="Hasta el puesto" className={claseCampo('max-w-20')}
              onChange={(e) => setHasta(Math.max(desde, Number(e.target.value)))} />
          </>
        )}
        <input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} maxLength={120} aria-label="Premio"
          placeholder="Ej.: playmat" className={claseCampo()} />
        <button type="submit" className={BOTON_SECUNDARIO} disabled={cambiar.isPending || !descripcion.trim()}>Sumar</button>
      </form>
    </Tarjeta>
  )
}
