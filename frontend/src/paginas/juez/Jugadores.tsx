// Los jugadores de un evento, primero los sancionados: cada uno abre su mazo y sus sanciones.

import { Link } from 'react-router'
import type { InscripcionesTienda, Sancion } from '../../api/tipos'
import { coincide } from '../../ui/formato'
import { Icono } from '../../ui/Icono'

export function Jugadores({ lista, sanciones, buscar }: { lista: InscripcionesTienda; sanciones: Sancion[]; buscar: string }) {
  const suyas = (id: number) => sanciones.filter((s) => s.inscripcionId === id)
  const jugadores = lista.anotados.filter((i) => coincide(buscar, i.nombre))
    .sort((a, b) => Number(suyas(b.id).length > 0) - Number(suyas(a.id).length > 0) || a.nombre.localeCompare(b.nombre))
  if (!jugadores.length && buscar.trim()) return <p className="text-[15px] leading-[22px] text-on-surface-variant">No hay nadie con ese nombre.</p>
  return (
    <ul aria-label="Jugadores" className="border-b border-surface-container-highest">
      {jugadores.map((i) => {
        const s = suyas(i.id)
        const estado = s.find((x) => x.tipo === 'DESCALIFICACION')?.texto ?? (s.length === 1 ? s[0].texto : s.length ? `${s.length} sanciones` : lista.evento.pideLista && !i.deckList ? 'Sin mazo' : '')
        return (
          <li key={i.id} className="border-t border-surface-container-highest">
            <Link to={`jugadores/${i.id}`} className="flex items-center justify-between gap-3.5 min-h-13 py-2 hover:bg-surface-container-low">
              <strong className="min-w-0 text-[15px] leading-5 font-semibold break-words">{i.nombre}</strong>
              <span className={`flex-none flex items-center gap-2.5 text-sm ${s.length ? 'text-primary-fixed' : 'text-outline'}`}>{estado}<Icono nombre="chevron_right" className="text-[20px] text-outline" /></span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
