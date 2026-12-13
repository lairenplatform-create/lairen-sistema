// Panel de tienda → Jueces: la tienda elige quién arbitra. Solo el juez activo puede entrar al panel;
// si no hay ninguno, arbitra la propia tienda ("juez de tienda"). Los jueces los crea el admin.

import { useState } from 'react'
import { useElegirMiJuez, useMisJueces } from '../../api/consultas'
import { useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { AvisoResultado, CabeceraAdmin, Tarjeta, type Resultado } from './piezas'

export function TiendaJueces() {
  const tienda = useSesion()?.tienda
  useTitulo(`${tienda?.nombre ?? 'Tienda'} · Jueces`)
  const jueces = useMisJueces()
  const elegir = useElegirMiJuez()
  const [resultado, setResultado] = useState<Resultado>(null)

  const hacerActivo = (juezId: number | null, nombre: string) => {
    setResultado(null)
    elegir.mutate(juezId, {
      onSuccess: () => setResultado({ tipo: 'ok', texto: <>Ahora arbitra <strong>{nombre}</strong>.</> }),
      onError: (error) => setResultado({ tipo: 'error', error }),
    })
  }

  const activo = jueces.data?.juezActivoId ?? null
  const opciones = [
    { id: null, nombre: `${tienda?.nombre ?? 'La tienda'} (juez de tienda)`, detalle: 'Ningún juez entra: arbitra la tienda', habilitado: true },
    ...(jueces.data?.jueces ?? []).map((j) => ({
      id: j.id as number | null, nombre: j.nombre, detalle: j.activo ? `Usuario ${j.username}` : 'Desactivado por el admin', habilitado: j.activo,
    })),
  ]

  return (
    <div className="flex flex-col gap-space-lg max-w-3xl">
      <CabeceraAdmin titulo="Jueces"
        descripcion="Elegí quién arbitra las fechas de tu tienda. Solo el juez activo puede entrar al panel; al cambiarlo, el anterior queda afuera en el momento. Los jueces nuevos los crea el admin." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <Tarjeta titulo="Quién arbitra" icono="gavel">
        {jueces.isPending ? (
          <Cargando />
        ) : jueces.isError ? (
          <MensajeError error={jueces.error} reintentar={() => void jueces.refetch()} />
        ) : (
          <ul aria-label="Jueces de la tienda" className="flex flex-col divide-y divide-surface-container">
            {opciones.map((o) => {
              const esActivo = o.id === activo
              return (
                <li key={o.id ?? 'tienda'} className="flex items-center gap-space-sm py-3">
                  <Icono nombre={o.id === null ? 'storefront' : 'person'} className={esActivo ? 'text-secondary' : 'text-outline'} />
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className="font-title-md text-title-md text-on-surface truncate">{o.nombre}</span>
                    <span className="font-body-sm text-body-sm text-outline">{o.detalle}</span>
                  </span>
                  {esActivo ? (
                    <span className="px-2 py-0.5 bg-secondary/15 text-secondary font-label-sm text-label-sm uppercase tracking-widest">Activo</span>
                  ) : (
                    <button type="button" onClick={() => hacerActivo(o.id, o.nombre)} disabled={!o.habilitado || elegir.isPending}
                      aria-label={`Hacer activo a ${o.nombre}`}
                      className="px-3 py-1.5 bg-surface-container hover:bg-surface-container-high text-on-surface-variant font-label-md text-label-md uppercase disabled:opacity-30 disabled:pointer-events-none">
                      Hacer activo
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Tarjeta>
    </div>
  )
}
