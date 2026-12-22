// Selector desplegable (para filtros en mobile): un botón "ETIQUETA · Valor ▾" que abre la lista de opciones.
// Mismo estilo de menú que "Tiendas" (Tier 2 de DESIGN.md).

import type { ReactNode } from 'react'
import { useDesplegable } from '../layout/useDesplegable'
import { Icono } from './Icono'

interface Opcion {
  /** undefined = sin filtro ("Todas"). */
  valor: string | undefined
  texto: string
  icono?: ReactNode
}

export function Selector({ etiqueta, opciones, valor, elegir }: {
  etiqueta: string
  opciones: Opcion[]
  valor: string | undefined
  elegir: (valor: string | undefined) => void
}) {
  const menu = useDesplegable()
  const actual = opciones.find((o) => o.valor === valor) ?? opciones[0]

  return (
    <div ref={menu.contenedor} className="relative min-w-0">
      <button ref={menu.boton} type="button" {...menu.propsBoton} onClick={menu.alternar}
        aria-label={`${etiqueta}: ${actual.texto}`}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 bg-surface-container-low border transition-colors ${
          menu.abierto ? 'border-secondary' : valor ? 'border-outline-variant' : 'border-transparent'
        }`}>
        <span className="flex flex-col items-start min-w-0">
          <span className="font-label-sm text-label-sm text-outline">{etiqueta}</span>
          <span className={`flex items-center gap-1.5 font-title-md text-title-md truncate ${valor ? 'text-on-surface' : 'text-on-surface-variant'}`}>
            {actual.icono}
            <span className="truncate">{actual.texto}</span>
          </span>
        </span>
        <Icono nombre="expand_more" className={`text-[20px] text-outline transition-transform ${menu.abierto ? 'rotate-180' : ''}`} />
      </button>

      {menu.abierto && (
        <ul id={menu.idMenu} role="listbox" aria-label={etiqueta}
          className="absolute left-0 right-0 top-full mt-1 z-40 bg-surface-container-low border border-surface-container-highest shadow-[0_8px_24px_rgba(0,0,0,0.6)] py-1">
          {opciones.map((o) => {
            const elegida = o.valor === valor
            return (
              <li key={o.valor ?? 'todas'} role="option" aria-selected={elegida}>
                <button type="button"
                  onClick={() => {
                    elegir(o.valor)
                    menu.cerrar()
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors ${
                    elegida ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}>
                  <span className="flex items-center gap-2 font-body-md text-body-md">{o.icono}{o.texto}</span>
                  {elegida && <Icono nombre="check" className="text-[18px] text-secondary" />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
