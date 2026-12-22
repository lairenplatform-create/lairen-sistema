// Las llaves del top: una columna por ronda, con las que faltan "Por definir". En el celular va la última arriba.

import { Link } from 'react-router'
import type { JugadorRef, Partido, Ronda } from '../../api/tipos'
import { esDelTop, nombreRonda } from '../../torneo/evento'
import { Icono } from '../../ui/Icono'

const FALTA: Record<number, string> = { 1: 'Final', 2: 'Semifinal', 4: 'Cuartos' }

export function Llaves({ rondas, yo }: { rondas: Ronda[]; yo?: number | null }) {
  const jugadas = rondas.filter(esDelTop)
  const columnas: { titulo: string; partidos: (Partido | null)[] }[] = jugadas.map((r) => ({ titulo: nombreRonda(r.etiqueta), partidos: r.partidos }))
  for (let n = (columnas.at(-1)?.partidos.length ?? 0) / 2; n >= 1; n /= 2) {
    columnas.push({ titulo: FALTA[n] ?? `Top ${n * 2}`, partidos: Array<null>(n).fill(null) })
  }
  return (
    <ol aria-label="Llaves" className="flex flex-col-reverse md:flex-row gap-6 md:gap-4">
      {columnas.map((c) => {
        const enJuego = c.partidos.some((p) => p?.resultado === 'EN_JUEGO')
        return (
          <li key={c.titulo} className="flex-1 min-w-0 flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={`font-headline-sm text-headline-sm font-semibold ${enJuego ? 'text-primary' : 'text-on-surface'}`}>{c.titulo}</h3>
              <span className="font-body-sm text-body-sm text-on-surface-variant">{enJuego ? 'En juego' : c.partidos[0] ? 'Terminó' : 'Por definir'}</span>
            </div>
            <ul className="flex-1 flex flex-col justify-around gap-2">
              {c.partidos.map((p, i) => (
                <li key={i} className={`flex flex-col gap-px ${p && yo && [p.jugadorA.id, p.jugadorB?.id].includes(yo) && p.resultado === 'EN_JUEGO' ? 'outline outline-primary/60' : ''}`}>
                  <Lado jugador={p?.jugadorA} partido={p} yo={yo} /><Lado jugador={p?.jugadorB} partido={p} yo={yo} />
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

function Lado({ jugador, partido, yo }: { jugador: JugadorRef | null | undefined; partido: Partido | null; yo?: number | null }) {
  const gano = !!jugador && partido?.ganadorId === jugador.id
  const perdio = !!jugador && partido?.ganadorId != null && !gano
  const fondo = jugador && jugador.id === yo ? 'bg-secondary-container' : gano ? 'bg-dorado-oscuro' : 'bg-surface-container-low'
  return (
    <span className={`flex items-center justify-between gap-2 min-h-11 px-4 text-[15px] ${fondo} ${gano ? 'font-bold text-primary' : perdio || !jugador ? 'text-outline' : 'font-semibold text-on-surface'}`}>
      {jugador ? <Link to={`/jugadores/${jugador.id}`} className="truncate hover:underline">{jugador.id === yo ? 'Vos' : jugador.nombre}</Link> : 'Por definir'}
      {gano && <><Icono nombre="crown" relleno className="text-[18px]" /><span className="sr-only">Ganó</span></>}
    </span>
  )
}
