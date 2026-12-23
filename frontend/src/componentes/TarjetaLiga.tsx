// Una liga en una lista: por qué fecha va y, a la derecha, mi puesto o quién va primero.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { FilaLiga, Liga, TablaLiga } from '../api/tipos'
import { puntos, textoFecha } from '../torneo/liga'
import { Arcos } from '../ui/Arcos'
import { filaClara } from '../ui/clases'
import { LogoTienda } from '../ui/LogoTienda'

export function TarjetaLiga({ tabla: { liga, filas }, logo, ...resto }: {
  tabla: TablaLiga
  donde: string
  logo?: Pick<Parameters<typeof LogoTienda>[0], 'regla' | 'subido'>
  miId?: number | null
}) {
  return (
    <EnLista to={`/ligas/${liga.id}`} nombre={liga.nombre} filas={filas} {...resto}
      logo={logo && <LogoTienda {...logo} className="h-11 w-11 md:h-16 md:w-16" />}>
      <Arcos liga={liga} />
      <TextoFecha liga={liga} />
    </EnLista>
  )
}

export function EnLista({ to, nombre, donde, logo, filas, miId, children }: {
  to: string
  nombre: string
  donde: string
  logo?: ReactNode
  filas: Pick<FilaLiga, 'jugadorId' | 'nombre' | 'posicion' | 'total'>[]
  miId?: number | null
  children: ReactNode
}) {
  const mia = filas.find((f) => f.jugadorId === miId)
  return (
    <Link to={to} className={`h-full flex items-center gap-3.5 md:gap-5 p-3.5 md:p-4.5 transition-colors ${filaClara(!!mia)}`}>
      {logo}
      <span className="flex-1 min-w-0 flex flex-col gap-2 md:gap-2.5">
        <span>
          <span className="block font-headline-sm text-xl md:text-2xl text-on-surface">{nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{donde}</span>
        </span>
        {children}
      </span>
      {mia ? (
        <span className="flex-none text-right font-body-sm text-body-sm text-on-surface-variant">
          <span className="block font-headline-md text-[28px] md:text-[40px] leading-none text-primary lining-nums">{mia.posicion}.º</span>
          {puntos(mia.total)}
        </span>
      ) : filas[0] && (
        <span className="flex-none max-w-30 text-right font-body-sm text-body-sm text-on-surface-variant">
          Primero<span className="block text-[15px] font-semibold text-on-surface">{filas[0].nombre}</span>
        </span>
      )}
    </Link>
  )
}

export function TextoFecha({ liga }: { liga: Liga }) {
  const ahora = liga.fechas.some((f) => f.estado === 'EN_CURSO')
  return <span className={`font-body-sm text-body-sm ${ahora ? 'text-primary' : 'text-on-surface-variant'}`}>{textoFecha(liga)}</span>
}
