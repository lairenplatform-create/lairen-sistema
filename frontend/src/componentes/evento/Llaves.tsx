// Las llaves del top: una columna por ronda, con las que faltan "Por definir". En el celular va la última arriba.
// El número es el puesto con el que entró cada uno.

import { Link } from 'react-router'
import type { FilaStanding, JugadorRef, Partido, Ronda } from '../../api/tipos'
import { llavesDe, type Llave } from '../../torneo/top'
import { Icono } from '../../ui/Icono'

const LINEA = 'before:hidden after:hidden md:before:absolute md:after:absolute before:border-[#6b5836] after:border-[#6b5836]'

export function Llaves({ rondas, standing, yo }: { rondas: Ronda[]; standing: FilaStanding[]; yo?: number | null }) {
  const columnas = llavesDe(rondas)
  const puestos = new Map(standing.map((f) => [f.jugador.id, f.posicion]))
  return (
    <ol aria-label="Llaves" className="flex flex-col-reverse md:flex-row gap-6 md:gap-12">
      {columnas.map((c, n) => {
        const enJuego = c.partidos.some((p) => p?.resultado === 'EN_JUEGO')
        return (
          <li key={c.titulo} className="flex-1 min-w-0 flex flex-col gap-2 md:gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={`font-headline-sm text-[22px] md:font-body-sm md:text-[15px] font-semibold ${enJuego ? 'text-primary' : 'text-on-surface'}`}>{c.titulo}</h3>
              <span className="md:sr-only font-body-sm text-body-sm text-on-surface-variant">{enJuego ? 'En juego' : c.partidos[0] ? 'Terminó' : 'Por definir'}</span>
            </div>
            <ul className="flex-1 flex flex-col gap-2.5 md:gap-0">
              {c.partidos.map((p, i) => (
                <li key={i} className={`relative flex-1 flex flex-col justify-center md:py-2 ${LINEA} ${
                  n ? 'md:before:block before:right-full before:top-1/2 before:w-6 before:border-t' : ''} ${
                  n < columnas.length - 1 ? `md:after:block after:left-full after:w-6 after:border-r ${i % 2 ? 'after:top-0 after:bottom-1/2 after:border-b' : 'after:top-1/2 after:bottom-0 after:border-t'}` : ''}`}>
                  <div className={`flex flex-col gap-px ${p?.resultado === 'EN_JUEGO' ? 'outline outline-primary' : ''}`}>
                    {(p ? [p.jugadorA, p.jugadorB] : [ganador(columnas[n - 1], i * 2), ganador(columnas[n - 1], i * 2 + 1)]).map((j, k) => <Lado key={k} jugador={j} puesto={j ? puestos.get(j.id) : undefined} partido={p} yo={yo} />)}
                  </div>
                </li>
              ))}
            </ul>
          </li>
        )
      })}
    </ol>
  )
}

/** El que ya pasó a una partida que todavía no se publicó. */
function ganador(columna: Llave | undefined, i: number) {
  const p = columna?.partidos[i]
  return p?.ganadorId ? [p.jugadorA, p.jugadorB].find((j) => j?.id === p.ganadorId) : undefined
}

function Lado({ jugador, puesto, partido, yo }: { jugador: JugadorRef | null | undefined; puesto?: number; partido: Partido | null; yo?: number | null }) {
  const gano = !!jugador && partido?.ganadorId === jugador.id
  const perdio = !!jugador && partido?.ganadorId != null && !gano
  const fondo = jugador && jugador.id === yo ? 'bg-secondary-container' : gano ? 'bg-dorado-oscuro' : 'bg-surface-container-low'
  return (
    <span className={`flex items-center gap-2 min-h-11.5 px-4 text-[15px] ${fondo} ${gano ? 'font-bold text-primary' : perdio || !jugador ? 'text-outline' : 'font-semibold text-on-surface'}`}>
      <span className="w-5 shrink-0 font-headline-sm text-lg font-semibold text-outline lining-nums">{puesto}</span>
      <span className="flex-1 min-w-0 truncate">
        {jugador ? <Link to={`/jugadores/${jugador.id}`} className="hover:underline">{jugador.id === yo ? 'Vos' : jugador.nombre}</Link> : 'Por definir'}
      </span>
      {gano && <><Icono nombre="crown" relleno className="text-[18px]" /><span className="sr-only">Ganó</span></>}
    </span>
  )
}
