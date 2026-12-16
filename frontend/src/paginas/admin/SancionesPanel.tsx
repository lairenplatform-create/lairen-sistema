// B13: el juez sanciona con motivo: advertencia, pierde la partida (el rival gana su mesa de la ronda en juego)
// o descalificación (además, drop y sin premios). Al sacarla, la mesa vuelve a como estaba.

import { useState } from 'react'
import { useSancion } from '../../api/consultas'
import type { Rondas, TipoSancion } from '../../api/tipos'
import { botonChico, claseCampo } from './estilos'
import { Tarjeta } from './piezas'

const TIPOS: [TipoSancion, string][] = [['ADVERTENCIA', 'Advertencia'], ['PIERDE_PARTIDA', 'Pierde la partida'], ['DESCALIFICACION', 'Descalificación']]

export function SancionesPanel({ id, datos, avisarError }: { id: number; datos: Rondas; avisarError: (e: unknown) => void }) {
  const sancion = useSancion(id)
  const [inscripcionId, setInscripcionId] = useState('')
  const [tipo, setTipo] = useState<TipoSancion>('ADVERTENCIA')
  const [motivo, setMotivo] = useState('')

  const sancionar = () => sancion.mutate({ inscripcionId: Number(inscripcionId), tipo, motivo: motivo.trim() },
    { onSuccess: () => setMotivo(''), onError: avisarError })

  return (
    <Tarjeta titulo="Sanciones" icono="gavel" subtitulo="Las ven el juez, la tienda, el admin y el jugador sancionado.">
      {datos.sanciones.length > 0 && (
        <ul aria-label="Sanciones del evento" className="flex flex-col divide-y divide-surface-container font-body-md text-body-md">
          {datos.sanciones.map((s) => (
            <li key={s.id} className="flex items-center justify-between gap-space-sm py-1.5">
              <span className="text-on-surface">
                <strong>{s.jugador}</strong> · {s.texto}{s.ronda !== null && ` (ronda ${s.ronda})`}
                <span className="text-outline"> · {s.motivo}</span>
              </span>
              <button type="button" className={botonChico} disabled={sancion.isPending} aria-label={`Sacar la sanción a ${s.jugador}: ${s.texto}`}
                onClick={() => sancion.mutate({ sacar: s.id }, { onError: avisarError })}>Sacar</button>
            </li>
          ))}
        </ul>
      )}
      <form aria-label="Sancionar" className="flex flex-wrap items-center gap-space-sm"
        onSubmit={(e) => { e.preventDefault(); if (inscripcionId && motivo.trim()) sancionar() }}>
        <select aria-label="Jugador" className={`${claseCampo()} w-48`} value={inscripcionId} onChange={(e) => setInscripcionId(e.target.value)}>
          <option value="">Elegí al jugador</option>
          {datos.jugadores.map((j) => <option key={j.inscripcionId} value={j.inscripcionId}>{j.nombre}</option>)}
        </select>
        <select aria-label="Sanción" className={`${claseCampo()} w-48`} value={tipo} onChange={(e) => setTipo(e.target.value as TipoSancion)}>
          {TIPOS.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
        </select>
        <input value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={200} aria-label="Motivo"
          placeholder="Motivo" className={`${claseCampo()} flex-1 min-w-40`} />
        <button type="submit" className={botonChico} disabled={sancion.isPending || !inscripcionId || !motivo.trim()}>Sancionar</button>
      </form>
    </Tarjeta>
  )
}
