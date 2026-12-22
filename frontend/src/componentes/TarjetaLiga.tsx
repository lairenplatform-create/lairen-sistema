// Una liga en una lista: por qué fecha va y, a la derecha, mi puesto o quién va primero.

import { Link } from 'react-router'
import type { Liga, TablaLiga } from '../api/tipos'
import { Arcos } from '../ui/Arcos'
import { filaClara } from '../ui/clases'
import { LogoTienda } from '../ui/LogoTienda'
import { textoFecha } from '../torneo/liga'

export function TarjetaLiga({ tabla, donde, logo, miId }: {
  tabla: TablaLiga
  donde: string
  logo?: Pick<Parameters<typeof LogoTienda>[0], 'regla' | 'subido'>
  miId?: number | null
}) {
  const { liga, filas } = tabla
  const mia = filas.find((f) => f.jugadorId === miId)
  return (
    <Link to={`/ligas/${liga.id}`} className={`h-full flex items-center gap-4 md:gap-5 p-4.5 transition-colors ${filaClara(!!mia)}`}>
      {logo && <LogoTienda {...logo} className="h-11 w-11 md:h-16 md:w-16" />}
      <span className="flex-1 min-w-0 flex flex-col gap-2.5">
        <span>
          <span className="block font-headline-sm text-2xl text-on-surface">{liga.nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{donde}</span>
        </span>
        <Arcos liga={liga} />
        <TextoFecha liga={liga} />
      </span>
      {mia ? (
        <span className="flex-none text-right font-body-sm text-body-sm text-on-surface-variant">
          <span className="block font-headline-md text-[40px] leading-none text-primary lining-nums">{mia.posicion}.º</span>
          {mia.total} puntos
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
