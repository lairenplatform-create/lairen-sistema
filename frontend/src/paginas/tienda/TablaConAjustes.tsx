// La tabla de la liga para la tienda: cada jugador se abre con lo que sumó en cada fecha y sus ajustes.

import { useState } from 'react'
import { useAjusteLiga } from '../../api/consultas'
import type { AjusteLiga, TablaLiga } from '../../api/tipos'
import { comoSuma, renglonesDe } from '../../torneo/liga'
import { ALERTA, BOTON_PRINCIPAL, ENLACE } from '../../ui/clases'
import { Campo, clase, Selector } from './campos'
import { Corona, Falla } from './piezas'

const NUMERO = 'flex-none w-14 md:w-[90px] text-right datos'

export function TablaConAjustes({ tabla }: { tabla: TablaLiga }) {
  const { liga, ajustes } = tabla
  const [abierto, setAbierto] = useState<number | string>()
  const filas = renglonesDe(tabla)
  return (
    <div className="flex flex-col gap-4">
      {!filas.length ? <p className="text-[15px] leading-[22px] text-on-surface-variant">La tabla aparece cuando se juega la primera fecha.</p> : (
        <div>
          <div aria-hidden="true" className="flex gap-2 px-1 md:px-4 pb-2 text-[13px] leading-[18px] text-outline"><span className="w-8.5" /><span className="flex-1">Jugador</span><span className={NUMERO}>Fechas</span><span className={NUMERO}>Puntos</span></div>
          <ol aria-label="Tabla">
            {filas.map((f, i) => {
              const clave = f.id ?? f.nombre
              const on = clave === abierto
              const detalle = f.detalle.filter((d) => d.rotulo !== 'Ajuste')
              return (
                <li key={clave} className={`border-t border-surface-container-highest ${on ? 'bg-surface-container-low' : ''}`}>
                  <button type="button" aria-expanded={on} onClick={() => setAbierto(on ? undefined : clave)} className="w-full flex items-center gap-2 min-h-12 px-1 md:px-4 text-left text-[15px] leading-5">
                    <span className="flex-none w-8.5 text-outline">{f.posicion}.º</span>
                    <span className={`flex-1 min-w-0 flex items-center gap-2 font-semibold ${i ? '' : 'text-primary'}`}><span className="truncate">{f.nombre}</span>{!i && <Corona />}</span>
                    <span className={`${NUMERO} text-on-surface-variant`}>{f.fechas}</span>
                    <strong className={NUMERO}>{f.puntos}</strong>
                  </button>
                  {on && (
                    <>
                      <div className="flex flex-col gap-2 px-1 md:px-4 pt-0.5 pb-3.5">
                        <ul className="grid grid-cols-4 md:grid-cols-8 gap-1">
                          {detalle.map((d) => (
                            <li key={d.rotulo} className="min-w-0 px-1 py-2 text-center bg-surface-container-lowest">
                              <span className="block text-xs text-outline">{d.rotulo}</span>
                              <span className={`block pt-0.5 text-base leading-[22px] font-semibold ${d.fuera ? 'line-through decoration-2 decoration-[#a8423f] text-outline' : d.valor === 'Faltó' ? 'text-outline' : ''}`}>{d.valor}</span>
                            </li>
                          ))}
                        </ul>
                        {detalle.some((d) => d.fuera) && <span className="text-[13px] leading-[18px] text-on-surface-variant">Las tachadas no cuentan.</span>}
                      </div>
                      {f.id !== null && <Ajustes ligaId={liga.id} jugadorId={f.id} suyos={ajustes.filter((a) => a.jugadorId === f.id)} cerrada={liga.cerrada} />}
                    </>
                  )}
                </li>
              )
            })}
          </ol>
        </div>
      )}
      <div className="flex flex-col gap-1.5 text-sm leading-[22px] text-on-surface-variant">
        <p>{comoSuma(liga.reglas)} Si empatan, va primero quien jugó contra rivales más fuertes.</p>
        {liga.propias.map((t, i) => <p key={i}>{t}</p>)}
      </div>
    </div>
  )
}

function Ajustes({ ligaId, jugadorId, suyos, cerrada }: { ligaId: number; jugadorId: number; suyos: AjusteLiga[]; cerrada: boolean }) {
  const ajustar = useAjusteLiga(ligaId)
  const [abierto, setAbierto] = useState(false)
  const [que, setQue] = useState('suma')
  const [cuantos, setCuantos] = useState('1')
  const [motivo, setMotivo] = useState('')
  const [mal, setMal] = useState('')
  const guardar = () => {
    const n = Number(cuantos)
    const error = !Number.isInteger(n) || n < 1 || n > 99 ? 'Escribí de 1 a 99 puntos.' : !motivo.trim() ? 'Escribí el motivo.' : ''
    setMal(error)
    if (!error) ajustar.mutate({ jugadorId, puntos: que === 'resta' ? -n : n, motivo: motivo.trim() }, { onSuccess: () => { setAbierto(false); setCuantos('1'); setMotivo('') } })
  }
  return (
    <div className="flex flex-col px-1 md:px-4 pb-2.5 empty:hidden">
      {suyos.map((a) => (
        <div key={a.id} className="flex items-center gap-3 min-h-11 text-sm leading-5">
          <strong className="flex-none w-8.5 font-bold text-primary">{a.puntos > 0 ? '+' : '−'}{Math.abs(a.puntos)}</strong>
          <span className="flex-1 min-w-0">{a.motivo}</span>
          {!cerrada && <button type="button" disabled={ajustar.isPending} onClick={() => ajustar.mutate({ quitar: a.id })} className={`${ENLACE} !text-error`}>Sacar</button>}
        </div>
      ))}
      {!cerrada && !abierto && <button type="button" onClick={() => setAbierto(true)} className={`${ENLACE} self-start`}>Ajustar puntos</button>}
      {!cerrada && abierto && (
        <div className="max-w-[560px] flex flex-col gap-3 pt-1">
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Qué hacer">{(id) => <Selector id={id} valor={que} cambiar={setQue}><option value="suma">Sumar</option><option value="resta">Restar</option></Selector>}</Campo>
            <Campo etiqueta="Puntos">{(id) => <input id={id} type="number" inputMode="numeric" min={1} value={cuantos} onChange={(e) => setCuantos(e.target.value)} className={clase(false)} />}</Campo>
          </div>
          <Campo etiqueta="Motivo">{(id) => <input id={id} autoComplete="off" maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={clase(false)} />}</Campo>
          {mal && <span role="alert" className={ALERTA}>{mal}</span>}
          <div className="flex items-center gap-6">
            <button type="button" disabled={ajustar.isPending} onClick={guardar} className={BOTON_PRINCIPAL}>Guardar</button>
            <button type="button" onClick={() => { setAbierto(false); setMal('') }} className={ENLACE}>Cancelar</button>
          </div>
        </div>
      )}
      <Falla error={ajustar.error} />
    </div>
  )
}
