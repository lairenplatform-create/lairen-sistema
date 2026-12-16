// /tiendas/:id. Las del torneo muestran su tabla (TablaTienda); las nuevas, su página: dónde queda, horarios,
// presentación y contacto. Sus eventos y ligas llegan más adelante.

import { ApiError } from '../api/cliente'
import { useTienda } from '../api/consultas'
import type { TiendaDetalle } from '../api/tipos'
import { InfoTienda } from '../componentes/InfoTienda'
import { SobreLaTienda } from '../componentes/SobreLaTienda'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { LogoTienda } from '../ui/LogoTienda'
import { heraldica, urlLogo } from '../ui/tiendas'
import { NoEncontrada } from './Errores'
import { TablaTienda } from './TablaTienda'

export function PaginaTienda() {
  const id = useIdParam('tiendaId')
  const tienda = useTienda(id)
  if (id === undefined) return <NoEncontrada />
  if (tienda.isPending) return <Cargando />
  if (tienda.error instanceof ApiError && tienda.error.status === 404) return <NoEncontrada />
  if (tienda.isError) return <MensajeError error={tienda.error} reintentar={() => void tienda.refetch()} />
  return tienda.data.enTorneo ? <TablaTienda /> : <TiendaNueva tienda={tienda.data} />
}

function TiendaNueva({ tienda: t }: { tienda: TiendaDetalle }) {
  useTitulo(t.nombre)
  const donde = [t.ciudad, t.provincia].filter(Boolean).join(', ')

  return (
    <section className="contenedor py-space-lg flex flex-col gap-space-lg">
      <div className="flex items-center gap-space-md">
        <LogoTienda regla={t.regla} subido={urlLogo(t)} className="h-16 w-16" />
        <div className="min-w-0">
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Tienda</span>
          <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">
            {t.nombre}
          </h1>
          {donde && <p className="font-body-md text-body-md text-on-surface-variant">{donde}</p>}
        </div>
      </div>
      <InfoTienda tienda={t} h={heraldica(t.regla)} />
      <SobreLaTienda tienda={t} />
      <section aria-label="Próximos eventos">
        <h2 className="font-title-md text-title-md text-on-surface mb-space-sm">Próximos eventos</h2>
        <Vacio titulo="No tiene eventos cargados por ahora." />
      </section>
    </section>
  )
}
