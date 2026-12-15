// Balance territorial por tienda: design/stitch/inicio_tabla_general (Heraldic Faction Scoreboards) y mobile.
// Se arma con las tablas de cada tienda: puntos repartidos en su tabla, jugadores que pasaron y fechas jugadas.

import { Link } from 'react-router'
import type { BalanceTienda } from '../torneo/balance'
import { Icono } from '../ui/Icono'
import { heraldica } from '../ui/tiendas'

export function BalanceTerritorial({ balance }: { balance: BalanceTienda[] }) {
  const total = balance.reduce((s, b) => s + b.puntos, 0)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">Copa de tiendas</span>
        <span className="text-outline-variant">•</span>
        <span className="font-label-sm text-label-sm uppercase text-outline">{total} pts en total</span>
      </div>
      <h2 className="font-headline-md text-headline-md text-on-surface flex items-center gap-2">
        <Icono nombre="fort" className="text-secondary md:hidden" />
        Balance territorial por tienda
      </h2>
      <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">
        Los puntos que repartió la tabla de cada tienda.
      </p>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {balance.map((b, i) => {
          const h = heraldica(b.tienda.regla)
          const parte = total === 0 ? 0 : (b.puntos * 100) / total
          return (
            <Link key={b.tienda.id} to={`/?tabla=${b.tienda.id}`}
              className="bg-surface-container-low hover:bg-surface-container transition-colors p-4 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${h.punto}`} />
                  <span className="font-title-md text-title-md text-on-surface truncate">{b.tienda.nombre}</span>
                  {i === 0 && total > 0 && (
                    <span className={`px-2 bg-surface-container font-label-sm text-label-sm uppercase ${h.texto}`}>Líder</span>
                  )}
                </div>
                <span className="font-title-md text-title-md text-on-surface font-bold whitespace-nowrap datos">
                  {b.puntos} pts <span className="font-body-sm text-body-sm text-outline font-normal">({parte.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="w-full bg-surface-container h-1.5 overflow-hidden">
                <div className={`h-full ${h.barra}`} style={{ width: `${parte}%` }} />
              </div>
              <div className="flex justify-between font-body-sm text-body-sm text-outline">
                <span>{b.jugadores} jugadores</span>
                <span>{b.fechas} {b.fechas === 1 ? 'fecha jugada' : 'fechas jugadas'}</span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
