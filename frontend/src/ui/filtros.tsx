// Piezas de las listas públicas (eventos, ligas y tiendas): pestañas, buscador y chips de zona.

import { useTiendasActivas } from '../api/consultas'
import { Icono } from './Icono'
import { PROVINCIAS } from './tiendas'

export function Pestanas<T extends string>({ etiqueta, opciones, valor, elegir }: {
  etiqueta: string
  opciones: { valor: T; texto: string }[]
  valor: T
  elegir: (valor: T) => void
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex gap-5 md:gap-7 overflow-x-auto border-b border-surface-container-highest">
      {opciones.map((o) => (
        <button key={o.valor} type="button" aria-pressed={o.valor === valor} onClick={() => elegir(o.valor)}
          className={`min-h-12 px-0.5 border-b-2 text-[15px] font-semibold whitespace-nowrap ${
            o.valor === valor ? 'border-primary text-primary' : 'border-transparent text-on-surface-variant hover:text-on-surface'
          }`}>
          {o.texto}
        </button>
      ))}
    </div>
  )
}

export function CampoBusqueda({ etiqueta, texto, valor, cambiar, className = '' }: {
  etiqueta: string
  texto: string
  valor: string
  cambiar: (valor: string) => void
  className?: string
}) {
  return (
    <label className={`flex items-center gap-2.5 px-3.5 min-w-0 bg-surface-container-low text-outline focus-within:outline-2 focus-within:outline-primary ${className}`}>
      <Icono nombre="search" />
      <input type="search" aria-label={etiqueta} placeholder={texto} value={valor} onChange={(e) => cambiar(e.target.value)}
        className="flex-1 min-w-0 h-12 bg-transparent text-on-surface placeholder:text-outline text-[15px] outline-none" />
    </label>
  )
}

export function Chip({ activo, elegir, children }: { activo: boolean; elegir: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={activo} onClick={elegir}
      className={`min-h-11 px-4 font-body-sm text-body-sm font-semibold whitespace-nowrap transition-colors ${
        activo ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'
      }`}>
      {children}
    </button>
  )
}

/** Las zonas que tienen alguna tienda; con una sola no hay nada que filtrar. */
export function FiltroZona({ zona, elegir }: { zona: string; elegir: (zona: string) => void }) {
  const { data: tiendas = [] } = useTiendasActivas()
  const zonas = PROVINCIAS.filter((p) => tiendas.some((t) => t.provincia === p))
  if (zonas.length < 2) return null
  return (
    <div role="group" aria-label="Filtrar por zona" className="flex flex-wrap gap-2">
      <Chip activo={!zona} elegir={() => elegir('')}>Todo</Chip>
      {zonas.map((z) => <Chip key={z} activo={zona === z} elegir={() => elegir(z)}>{z}</Chip>)}
    </div>
  )
}
