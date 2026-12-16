// Información de una tienda (día en que juega y dirección) con el botón "Ver en Maps", que deja elegir
// entre Google Maps y Waze. En el celular, los links abren la app si está instalada.

import type { Tienda } from '../api/tipos'
import { useDesplegable } from '../layout/useDesplegable'
import { Icono } from '../ui/Icono'
import { linkGoogleMaps, linkWaze } from '../ui/mapas'
import type { Heraldica } from '../ui/tiendas'

export function InfoTienda({ tienda, h }: { tienda: Pick<Tienda, 'diaJuego' | 'direccion'>; h: Heraldica }) {
  if (!tienda.diaJuego && !tienda.direccion) return null

  return (
    <section aria-label="Información" className="bg-surface-container-low p-space-md flex flex-col md:flex-row md:items-center gap-space-md">
      <h2 className={`font-label-sm text-label-sm uppercase tracking-widest md:w-32 shrink-0 ${h.texto}`}>Información</h2>
      <dl className="flex-1 grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-space-lg gap-y-space-sm">
        {tienda.diaJuego && (
          <div className="flex items-center gap-3">
            <Icono nombre="calendar_month" className={h.texto} />
            <div>
              <dt className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Día</dt>
              <dd className="font-title-md text-title-md text-on-surface">{tienda.diaJuego}</dd>
            </div>
          </div>
        )}
        {tienda.direccion && (
          <div className="flex items-center gap-3 min-w-0">
            <Icono nombre="location_on" className={h.texto} />
            <div className="min-w-0">
              <dt className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Dirección</dt>
              <dd className="font-body-md text-body-md text-on-surface">{tienda.direccion}</dd>
            </div>
          </div>
        )}
      </dl>
      {tienda.direccion && <VerEnMaps direccion={tienda.direccion} />}
    </section>
  )
}

function VerEnMaps({ direccion }: { direccion: string }) {
  const menu = useDesplegable()
  const opcion = 'flex items-center gap-2 px-4 py-2.5 font-label-md text-label-md uppercase tracking-wider text-on-surface hover:bg-surface-container'

  return (
    <div ref={menu.contenedor} className="relative shrink-0">
      <button ref={menu.boton} type="button" {...menu.propsBoton} onClick={menu.alternar}
        className="w-full md:w-auto flex items-center justify-center gap-2 px-5 py-2.5 bg-primary-container hover:bg-inverse-primary text-on-primary font-label-md text-label-md uppercase tracking-wider shadow-brasa transition-colors">
        <Icono nombre="map" className="text-[18px]" /> Ver en Maps
        <Icono nombre={menu.abierto ? 'expand_less' : 'expand_more'} className="text-[18px]" />
      </button>
      {menu.abierto && (
        <ul id={menu.idMenu} aria-label="Abrir con"
          className="absolute right-0 left-0 md:left-auto top-full mt-1 md:min-w-48 bg-[#181820] border border-[#3f3f46] shadow-[0_8px_24px_rgba(0,0,0,0.6)] py-1 z-50">
          <li>
            <a href={linkGoogleMaps(direccion)} target="_blank" rel="noopener noreferrer" onClick={menu.cerrar} className={opcion}>
              <Icono nombre="pin_drop" className="text-[18px] text-secondary" /> Google Maps
            </a>
          </li>
          <li>
            <a href={linkWaze(direccion)} target="_blank" rel="noopener noreferrer" onClick={menu.cerrar} className={opcion}>
              <Icono nombre="directions_car" className="text-[18px] text-secondary" /> Waze
            </a>
          </li>
        </ul>
      )}
    </div>
  )
}
