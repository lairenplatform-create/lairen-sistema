// El cuadro del corte: en el celular una ronda por pestaña, en la compu todas con sus líneas. Con `tocar` se carga quién ganó.

import { useState } from 'react'
import type { JugadorRef, MesaRonda, Rondas } from '../../api/tipos'
import { esDelTop } from '../../torneo/evento'
import { nombreLlave, puestosDe } from '../../torneo/top'
import { Pestanas } from '../../ui/filtros'
import { Corona } from './piezas'

type Tocar = (mesa: MesaRonda, ganadorId: number) => void

export function Cuadro({ datos, tocar, ocupado = false }: { datos: Rondas; tocar?: Tocar; ocupado?: boolean }) {
  const columnas: (MesaRonda | null)[][] = datos.rondas.filter(esDelTop).map((r) => r.mesas)
  const actual = columnas.length - 1
  while (columnas.at(-1)!.length > 1) columnas.push(Array<null>(columnas.at(-1)!.length / 2).fill(null))
  const puestos = datos.evento.tipo === 'REPECHAJE' ? null : puestosDe(columnas[0].flatMap((m) => (m ? [[m.a, m.b]] : [])))
  const [vista, setVista] = useState(actual)
  /** El que ya pasó a una partida que todavía no se publicó. */
  const pasa = (d: number, i: number) => {
    const m = columnas[d - 1]?.[i]
    return m?.ganadorId ? [m.a, m.b].find((j) => j?.id === m.ganadorId) : undefined
  }
  const llave = (d: number, i: number) => {
    const m = columnas[d][i]
    const lados = m ? [m.a, m.b] : [pasa(d, i * 2), pasa(d, i * 2 + 1)]
    const puede = tocar && m?.b && d === actual
    return (
      <div className={`flex flex-col gap-px ${tocar && m?.enJuego ? 'outline outline-primary' : ''}`}>
        {lados.map((j, k) => (
          <Lado key={k} jugador={j} puesto={j && puestos?.get(j.id)} mesa={m}
            tocar={puede && j ? () => m.ganadorId !== j.id && tocar(m, j.id) : undefined} ocupado={ocupado} />
        ))}
      </div>
    )
  }
  const titulo = (d: number) => nombreLlave(columnas[d].length)[0]
  return (
    <>
      <div className="lg:hidden flex flex-col gap-3.5">
        <Pestanas etiqueta="Ronda" valor={String(vista)} elegir={(v) => setVista(Number(v))} opciones={columnas.map((_, d) => ({ valor: String(d), texto: titulo(d) }))} />
        <ul aria-label={titulo(vista)} className="flex flex-col gap-3.5">{columnas[vista].map((_, i) => <li key={i}>{llave(vista, i)}</li>)}</ul>
      </div>
      <div className="max-lg:hidden overflow-x-auto">
        <ol aria-label="Llaves" className="flex p-px" style={{ minWidth: columnas.length * 210 }}>
          {columnas.map((mesas, d) => (
            <li key={d} className="flex-1 min-w-0 flex flex-col gap-2">
              <h3 className={`text-[15px] font-semibold ${d ? 'pl-6' : ''} ${tocar && d === actual ? 'text-primary' : 'text-on-surface-variant'}`}>{titulo(d)}</h3>
              <ul className="flex-1 flex flex-col">
                {mesas.map((_, i) => (
                  <li key={i} className={`relative flex-1 flex flex-col justify-center py-2 ${d ? 'pl-6' : ''} ${d < columnas.length - 1 ? 'pr-6' : ''}`}>
                    {d > 0 && <span aria-hidden="true" className="absolute left-0 top-1/2 w-6 border-t border-[#6b5836]" />}
                    {d < columnas.length - 1 && (
                      <span aria-hidden="true" className={`absolute right-0 w-6 h-1/2 border-r border-[#6b5836] ${i % 2 ? 'top-0 border-b' : 'top-1/2 border-t'}`} />
                    )}
                    {llave(d, i)}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}

function Lado({ jugador, puesto, mesa, tocar, ocupado }: {
  jugador: JugadorRef | null | undefined; puesto?: number | null; mesa: MesaRonda | null; tocar?: () => void; ocupado: boolean
}) {
  const directo = !!mesa && !mesa.b
  const gano = !!jugador && !directo && mesa?.ganadorId === jugador.id
  const perdio = !!jugador && !directo && mesa?.ganadorId != null && !gano
  const contenido = (
    <>
      <span className="flex-none w-7.5 font-headline-sm text-[19px] text-outline lining-nums">{puesto}</span>
      <span className="flex-1 min-w-0 truncate">{jugador?.nombre ?? (directo ? 'Pasa directo' : 'Por definir')}</span>
      {gano && <Corona />}
    </>
  )
  const clase = `w-full flex items-center min-h-12 px-3.5 text-left text-[15px] font-semibold ${gano ? 'bg-dorado-oscuro text-primary' : 'bg-surface-container-low'} ${perdio || !jugador ? 'text-outline' : ''}`
  return tocar
    ? <button type="button" disabled={ocupado} aria-label={`Ganó ${jugador!.nombre}`} aria-pressed={gano} onClick={tocar} className={`${clase} hover:bg-surface-container-high`}>{contenido}</button>
    : <div className={clase}>{contenido}</div>
}
