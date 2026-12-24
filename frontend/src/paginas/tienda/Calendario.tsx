// La fecha de un evento: se escribe (dd/mm/aaaa) o se elige en el calendario, que marca los días que ya tienen evento.

import { useId, useState } from 'react'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { claseCampo } from '../admin/estilos'

const dos = (n: number) => String(n).padStart(2, '0')
const FLECHA = 'w-12 h-12 grid place-items-center text-primary hover:text-primary-fixed disabled:opacity-40'

/** Devuelve el campo y el calendario como dos celdas de la grilla: el calendario ocupa todo el ancho, debajo de la hora. */
export function Calendario({ etiqueta = 'Fecha', texto, dia, hoy, ocupados, mal, cambiar }: {
  etiqueta?: string; texto: string; dia: string; hoy: string; ocupados: string[]; mal: boolean; cambiar: (texto: string) => void
}) {
  const id = useId()
  const [abierto, setAbierto] = useState(false)
  const [mes, setMes] = useState('')
  const [anio, n] = (mes || (dia || hoy).slice(0, 7)).split('-').map(Number)
  const correr = (meses: number) => { const d = new Date(anio, n - 1 + meses, 1); setMes(`${d.getFullYear()}-${dos(d.getMonth() + 1)}`) }
  const nombreMes = new Date(anio, n - 1, 1).toLocaleDateString('es-AR', { month: 'long' })
  const huecos = (new Date(anio, n - 1, 1).getDay() + 6) % 7
  const dias = Array.from({ length: new Date(anio, n, 0).getDate() }, (_, i) => `${anio}-${dos(n)}-${dos(i + 1)}`)
  return (
    <>
      <div className="min-w-0 flex flex-col gap-2">
        <label htmlFor={id} className="text-sm font-semibold">{etiqueta}</label>
        <span className="relative block">
          <input id={id} inputMode="numeric" autoComplete="off" placeholder="dd/mm/aaaa" value={texto} onChange={(e) => { cambiar(e.target.value); setMes('') }}
            className={claseCampo(`pr-13 ${mal ? '!border-error' : '!border-outline'}`)} />
          <button type="button" aria-label={`Elegir en el calendario: ${etiqueta}`} aria-expanded={abierto} onClick={() => { setAbierto(!abierto); setMes('') }}
            className="absolute right-0 top-0 w-12 h-12 grid place-items-center text-primary hover:text-primary-fixed"><Icono nombre="calendar_today" className="text-[20px]" /></button>
        </span>
      </div>
      {abierto && (
        <div className="order-last col-span-2 px-2 pt-1 pb-3 bg-surface-container-low">
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Mes anterior" disabled={`${anio}-${dos(n)}` <= hoy.slice(0, 7)} onClick={() => correr(-1)} className={FLECHA}><Icono nombre="chevron_left" /></button>
            <strong aria-live="polite" className="font-headline-sm text-[22px] leading-[1.2] font-semibold">{nombreMes[0].toUpperCase()}{nombreMes.slice(1)} {anio}</strong>
            <button type="button" aria-label="Mes siguiente" onClick={() => correr(1)} className={FLECHA}><Icono nombre="chevron_right" /></button>
          </div>
          <div aria-hidden="true" className="grid grid-cols-7 text-center text-[13px] leading-7 text-outline">{['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'].map((d) => <span key={d}>{d}</span>)}</div>
          <div role="group" aria-label="Día" className="grid grid-cols-7 gap-0.5">
            {dias.map((d, i) => {
              const lleno = ocupados.includes(d)
              const elegido = d === dia
              return (
                <button key={d} type="button" disabled={d < hoy} aria-pressed={elegido} style={i ? undefined : { gridColumnStart: huecos + 1 }}
                  aria-label={`${momentoArgentina(`${d}T12:00:00-03:00`).dia} ${i + 1}${lleno ? ', ya tenés un evento' : ''}`}
                  onClick={() => { cambiar(d.split('-').reverse().join('/')); setAbierto(false) }}
                  className={`relative h-12 text-base font-semibold datos ${elegido ? 'rounded-t-full bg-primary text-on-primary' : 'enabled:hover:bg-surface-container-high disabled:text-[#5f5a52]'}`}>
                  {i + 1}
                  {lleno && <span aria-hidden="true" className={`absolute left-1/2 bottom-1.5 w-[5px] h-[5px] -ml-[2.5px] rounded-full ${elegido ? 'bg-on-primary' : 'bg-primary'}`} />}
                </button>
              )
            })}
          </div>
        </div>
      )}
    </>
  )
}
