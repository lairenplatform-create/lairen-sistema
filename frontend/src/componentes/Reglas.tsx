// Reglas del torneo. Ocupa el lugar del "Edicto de Juez Principal" de Stitch (inicio_tabla_general),
// con el mismo estilo de aviso (Parchment Ruling Callout de DESIGN.md: fondo oscuro y riel de color a la izquierda).

import type { ReactNode } from 'react'
import { DESEMPATES, REGLA_GENERAL } from '../torneo/reglas'
import { Icono } from '../ui/Icono'

export function Reglas() {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 text-primary font-label-sm text-label-sm uppercase tracking-widest">
        <Icono nombre="gavel" className="text-[16px]" />
        Reglamento
      </div>
      <h2 className="font-headline-md text-headline-md text-on-surface">Reglas</h2>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <Aviso riel="bg-primary-container" titulo="Tabla general" icono="military_tech">
          <Lista puntos={REGLA_GENERAL.puntos} />
        </Aviso>
        <Aviso riel="bg-primary-container" titulo="Ligas de cada tienda" icono="storefront">
          <Lista puntos={['Cada tienda arma sus ligas con sus propias reglas: puntos, descartes y extras.', 'Su tabla está en la página de la liga.']} />
        </Aviso>
        <Aviso riel="bg-secondary" titulo="Desempates" icono="balance">
          <ol className="flex flex-col gap-2">
            {DESEMPATES.map((d, i) => (
              <li key={d} className="flex gap-2 font-body-md text-body-md text-on-surface-variant">
                <span className="font-title-md text-title-md text-secondary datos">{i + 1}.</span>
                <span>{d}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 font-body-sm text-body-sm text-outline">Se usan en la tabla general y en las de cada tienda.</p>
        </Aviso>
      </div>
    </div>
  )
}

function Aviso({ riel, titulo, icono, children }: {
  riel: string
  titulo: string
  icono: string
  children: ReactNode
}) {
  return (
    <section className="relative bg-surface-container p-space-md pl-6 overflow-hidden">
      <div className={`absolute top-0 left-0 w-1 h-full ${riel}`} />
      <h3 className="font-headline-sm text-headline-sm text-on-surface flex items-center gap-2 mb-3">
        <Icono nombre={icono} className="text-secondary" />
        {titulo}
      </h3>
      {children}
    </section>
  )
}

function Lista({ puntos }: { puntos: string[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {puntos.map((p) => (
        <li key={p} className="flex gap-2 font-body-md text-body-md text-on-surface-variant">
          <span className="text-outline-variant text-[8px] mt-1.5">◆</span>
          <span>{p}</span>
        </li>
      ))}
    </ul>
  )
}
