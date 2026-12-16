// Standing de un evento.
// Sin tienda del jugador (el back no la tiene); los subtipos del mazo salen al terminar un evento con deck list. La columna "Mesa / rival" es de la ronda actual.

import { Link } from 'react-router'
import type { FilaStanding } from '../../api/tipos'
import { textoRecord, type Cruce } from '../../torneo/evento'
import { porcentaje } from '../../ui/formato'
import { Icono } from '../../ui/Icono'

const PODIO: Record<number, string> = {
  1: 'bg-secondary text-on-secondary',
  2: 'bg-[#e4e4e7] text-surface-container-lowest',
  3: 'bg-bronce text-white',
}
const RIEL: Record<number, string> = { 1: 'border-l-secondary', 2: 'border-l-[#e4e4e7]', 3: 'border-l-bronce' }

function Posicion({ n }: { n: number }) {
  return PODIO[n] ? (
    <span className={`inline-flex items-center justify-center w-7 h-7 font-label-md text-label-md font-bold ${PODIO[n]}`}>{n}</span>
  ) : (
    <span className="inline-flex items-center justify-center w-7 h-7 font-label-md text-label-md text-outline font-bold">{n}</span>
  )
}

function CeldaCruce({ cruce, enCurso }: { cruce: Cruce | undefined; enCurso: boolean }) {
  if (!cruce) return <span className="text-outline">—</span>
  if (!cruce.rival) return <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Bye</span>
  return (
    <span className="flex flex-col items-end">
      <span className={`font-label-md text-label-md flex items-center gap-1 ${enCurso ? 'text-primary-container' : 'text-on-surface-variant'}`}>
        {enCurso && <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />}
        Mesa {cruce.mesa}
      </span>
      <span className="font-body-sm text-body-sm text-outline">vs {cruce.rival.nombre}</span>
    </span>
  )
}

function PremioDe({ texto }: { texto: string }) {
  return (
    <span className="flex items-center gap-1 font-body-sm text-body-sm text-secondary" title="Premio">
      <Icono nombre="redeem" className="text-[14px]" /> {texto}
    </span>
  )
}

export function StandingEvento({ standing, cruces, enCurso, titulo }: {
  standing: FilaStanding[]
  cruces: Map<number, Cruce>
  /** Si el evento está en curso, el cruce de la ronda actual se marca en vivo. */
  enCurso: boolean
  titulo: string
}) {
  return (
    <div className="flex flex-col gap-space-sm">
      <div className="flex items-center justify-between px-1">
        <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">{titulo}</span>
        <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline md:hidden">Pts / OMW%</span>
      </div>

      {/* Desktop */}
      <div className="hidden md:block bg-surface-container-lowest overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-surface-container text-outline font-label-sm text-label-sm uppercase tracking-widest">
              <th scope="col" className="py-3 px-4 w-16 text-center">Pos</th>
              <th scope="col" className="py-3 px-4">Jugador</th>
              <th scope="col" className="py-3 px-4 text-right">Puntos</th>
              <th scope="col" className="py-3 px-4 text-center">Récord</th>
              <th scope="col" className="py-3 px-4 text-right">OMW%</th>
              <th scope="col" className="py-3 px-4 text-right">Mesa / rival</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-surface-container-low">
            {standing.map((f) => (
              <tr key={f.jugador.id} className={`relative bg-surface-container-lowest hover:bg-surface-container transition-colors group border-l-[3px] ${RIEL[f.posicion] ?? 'border-l-transparent'}`}>
                <td className="py-3 px-4 text-center"><Posicion n={f.posicion} /></td>
                <td className="py-3 px-4">
                  <Link to={`/jugadores/${f.jugador.id}`} className="font-title-md text-title-md text-on-surface group-hover:text-primary transition-colors">
                    {f.jugador.nombre}
                  </Link>
                  {f.subtipos && <span className="block font-body-sm text-body-sm text-outline">{f.subtipos}</span>}
                  {f.descalificado && <span className="block font-label-sm text-label-sm uppercase tracking-widest text-error">Descalificado</span>}
                  {f.premios.map((p) => <PremioDe key={p} texto={p} />)}
                </td>
                <td className="py-3 px-4 text-right datos">
                  <span className={`font-headline-sm text-headline-sm ${f.posicion === 1 ? 'text-secondary' : 'text-on-surface'}`}>{f.puntos}</span>
                  <span className="font-label-sm text-label-sm text-outline"> pts</span>
                </td>
                <td className="py-3 px-4 text-center datos">
                  <span className="px-2 py-0.5 bg-surface-container font-label-md text-label-md text-on-surface whitespace-nowrap">{textoRecord(f.record)}</span>
                  {f.record.byes > 0 && <span className="block font-body-sm text-body-sm text-outline mt-0.5">+{f.record.byes} bye</span>}
                </td>
                <td className="py-3 px-4 text-right font-body-md text-body-md text-on-surface-variant datos">{porcentaje(f.datoOponente)}</td>
                <td className="py-3 px-4 text-right"><CeldaCruce cruce={cruces.get(f.jugador.id)} enCurso={enCurso} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile */}
      <div className="md:hidden flex flex-col gap-space-xs">
        {standing.map((f) => {
          const cruce = cruces.get(f.jugador.id)
          return (
            <Link key={f.jugador.id} to={`/jugadores/${f.jugador.id}`}
              className={`flex items-center justify-between gap-space-sm bg-surface-container-low p-space-sm border-l-[3px] ${RIEL[f.posicion] ?? 'border-l-transparent'}`}>
              <div className="flex items-center gap-space-sm min-w-0">
                <Posicion n={f.posicion} />
                <div className="flex flex-col min-w-0">
                  <span className="font-title-md text-title-md text-on-surface truncate">{f.jugador.nombre}</span>
                  {f.subtipos && <span className="font-body-sm text-body-sm text-outline truncate">{f.subtipos}</span>}
                  <span className="font-body-sm text-body-sm text-outline truncate">
                    {textoRecord(f.record)}{f.record.byes > 0 ? ` +${f.record.byes} bye` : ''}
                    {cruce && (cruce.rival ? ` · Mesa ${cruce.mesa} vs ${cruce.rival.nombre}` : ' · Bye')}
                  </span>
                  {f.descalificado && <span className="block font-label-sm text-label-sm uppercase tracking-widest text-error">Descalificado</span>}
                  {f.premios.map((p) => <PremioDe key={p} texto={p} />)}
                </div>
              </div>
              <div className="flex flex-col items-end shrink-0 datos">
                <span className={`font-title-md text-title-md font-bold ${f.posicion === 1 ? 'text-secondary' : 'text-on-surface'}`}>{f.puntos} pts</span>
                <span className="font-label-sm text-label-sm text-outline">{porcentaje(f.datoOponente)}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
