// Los campos de los formularios de la tienda: crear un evento o una liga.

import { useId, type ReactNode } from 'react'
import { hastaDe, premiosDe, siguientePremio, type RenglonPremio } from '../../torneo/formulario'
import { ALERTA, ENLACE } from '../../ui/clases'
import { Icono } from '../../ui/Icono'
import { claseCampo } from '../admin/estilos'

// oxlint-disable-next-line react/only-export-components
export const clase = (mal: boolean, extra = '') => claseCampo(`${mal ? '!border-error' : '!border-outline'} ${extra}`)

export function Campo({ etiqueta, children }: { etiqueta: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return <div className="min-w-0 flex flex-col gap-2"><label htmlFor={id} className="text-sm font-semibold">{etiqueta}</label>{children(id)}</div>
}

export function Selector({ id, valor, cambiar, disabled, etiqueta, children }: {
  id?: string; valor: string; cambiar: (v: string) => void; disabled?: boolean; etiqueta?: string; children: ReactNode
}) {
  return (
    <span className="relative block">
      <select id={id} aria-label={etiqueta} value={valor} disabled={disabled} onChange={(e) => cambiar(e.target.value)} className={clase(false, 'appearance-none pr-9')}>{children}</select>
      <Icono nombre="expand_more" className="absolute right-2.5 top-3 text-primary pointer-events-none" />
    </span>
  )
}

export function Tilde({ marcado, cambiar, titulo, children }: { marcado: boolean; cambiar: () => void; titulo: string; children?: ReactNode }) {
  return (
    <label className="flex items-center gap-3 min-h-11 cursor-pointer">
      <input type="checkbox" checked={marcado} onChange={cambiar} className="flex-none w-5.5 h-5.5 accent-primary" />
      <span><span className="block text-[15px] leading-5">{titulo}</span>{children && <span className="block text-[13px] leading-[18px] text-on-surface-variant">{children}</span>}</span>
    </label>
  )
}

export function Premios({ renglones, cambiar, error }: { renglones: RenglonPremio[]; cambiar: (r: RenglonPremio[]) => void; error: string }) {
  const poner = (i: number, cambio: Partial<RenglonPremio>) => cambiar(renglones.map((r, j) => (j === i ? { ...r, ...cambio } : r)))
  // el rango de cada uno, aunque todavía no tenga texto
  const rangos = premiosDe(renglones.map((r, i) => ({ ...r, texto: String(i) })).filter((r) => hastaDe(r) > 0))
  return (
    <fieldset className="min-w-0 flex flex-col gap-2.5">
      <legend className="pb-2 font-headline-sm text-[22px] leading-[1.2] font-semibold">Premios (opcional)</legend>
      {renglones.map((r, i) => {
        const rango = rangos.find((x) => x.descripcion === String(i))
        return (
          <div key={i} className="flex items-start gap-2">
            <div className="flex-none w-28 flex flex-col gap-2">
              <Selector etiqueta="Para quién es" valor={r.para} cambiar={(para) => poner(i, { para })}>
                {['1', '2', '3', '4'].map((n) => <option key={n} value={n}>{n}.º</option>)}
                {['4', '8', '16', '32'].map((n) => <option key={n} value={`t${n}`}>Top {n}</option>)}
                <option value="otro">Otro top</option>
              </Selector>
              {r.para === 'otro' && <input type="number" inputMode="numeric" min={1} aria-label="Hasta qué puesto" placeholder="Puesto" value={r.hasta} onChange={(e) => poner(i, { hasta: e.target.value })} className={clase(!!error)} />}
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <input autoComplete="off" maxLength={200} aria-label={`Premio ${i + 1}`} value={r.texto} onChange={(e) => poner(i, { texto: e.target.value })} className={clase(false)} />
              {rango && rango.desde < rango.hasta && <span className="text-[13px] leading-[18px] text-primary-fixed">Del {rango.desde}.º al {rango.hasta}.º</span>}
            </div>
            <button type="button" aria-label={`Sacar el premio ${i + 1}`} onClick={() => cambiar(renglones.filter((_, j) => j !== i))}
              className="flex-none w-11 h-12 -mr-3 grid place-items-center text-on-surface-variant hover:text-on-surface"><Icono nombre="close" /></button>
          </div>
        )
      })}
      {error && <span role="alert" className={ALERTA}>{error}</span>}
      <button type="button" onClick={() => cambiar([...renglones, siguientePremio(renglones)])} className={`${ENLACE} self-start`}>{renglones.length ? 'Agregar otro premio' : 'Agregar premios'}</button>
      {renglones.length > 0 && <p className="text-sm text-on-surface-variant">Cada jugador se lleva solo el mejor premio que le toca.</p>}
    </fieldset>
  )
}
