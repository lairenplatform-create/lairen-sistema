// Las posiciones de un evento, en una sola tabla para compu y celular. Los subtipos del mazo y los premios salen
// al terminar.

import { useState } from 'react'
import { Link } from 'react-router'
import type { FilaStanding } from '../../api/tipos'
import { textoRecord } from '../../torneo/evento'
import { CampoBusqueda } from '../../ui/filtros'
import { coincide, porcentaje } from '../../ui/formato'
import { Icono } from '../../ui/Icono'

export function StandingEvento({ standing, enCurso, yo }: {
  standing: FilaStanding[]
  enCurso: boolean
  yo?: number | null
}) {
  const [buscar, setBuscar] = useState('')
  const filas = standing.filter((f) => coincide(buscar, f.jugador.nombre))
  return (
    <>
    <CampoBusqueda etiqueta="Buscar en las posiciones" texto="Buscar jugador" valor={buscar} cambiar={setBuscar} className="mb-4" />
    {!filas.length ? <p className="text-[15px] leading-[22px] text-on-surface-variant">No hay nadie con ese nombre.</p> : <table className="w-full text-[15px] datos">
      <thead className="font-body-sm text-body-sm text-outline">
        <tr>
          <th scope="col" className="w-10 md:w-14 pb-2"><span className="sr-only">Puesto</span></th>
          <th scope="col" className="pb-2 text-left font-normal">Jugador</th>
          <th scope="col" className="pb-2 px-2 text-right font-normal">Récord</th>
          <th scope="col" className="pb-2 px-2 text-right font-normal"><abbr title="Promedio de victorias de sus rivales" className="no-underline">OMW%</abbr></th>
          <th scope="col" className="pb-2 pr-3 md:pr-5 text-right font-normal">Puntos</th>
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => {
          const primero = f.posicion === 1
          return (
            <tr key={f.jugador.id} className={`border-t border-surface-container-highest ${f.jugador.id === yo ? 'bg-secondary-container' : ''}`}>
              <td className={`h-11.5 pl-3 md:pl-5 font-semibold ${primero ? 'text-primary' : 'text-outline'}`}>{f.posicion}</td>
              <td className="py-1.5">
                <span className="flex items-center gap-2">
                  <Link to={`/jugadores/${f.jugador.id}`} className={`font-semibold hover:underline ${primero ? 'text-primary' : 'text-on-surface'}`}>{f.jugador.id === yo ? 'Vos' : f.jugador.nombre}</Link>
                  {primero && !enCurso && <Icono nombre="crown" relleno className="text-primary text-[18px]" />}
                </span>
                {f.subtipos && <span className="block font-body-sm text-body-sm text-outline">{f.subtipos}</span>}
                {f.descalificado && <span className="block font-body-sm text-body-sm text-error">Descalificado</span>}
                {f.premios.map((p) => <span key={p} className="flex items-center gap-1 font-body-sm text-body-sm text-primary"><Icono nombre="redeem" className="text-[14px]" /> {p}</span>)}
              </td>
              <td className="px-2 text-right text-on-surface-variant whitespace-nowrap">
                {textoRecord(f.record)}{f.record.byes > 0 && <span className="block font-body-sm text-body-sm text-outline">+{f.record.byes} gratis</span>}
              </td>
              <td className="px-2 text-right text-on-surface-variant">{porcentaje(f.datoOponente)}</td>
              <td className="pr-3 md:pr-5 text-right font-bold">{f.puntos}</td>
            </tr>
          )
        })}
      </tbody>
    </table>}
    </>
  )
}
