// Barra inferior mobile: íconos + etiqueta, ítem activo en Forge Fire.
// "Tiendas" va a la derecha de "Inicio" y abre el menú de tiendas hacia arriba.

import { Fragment } from 'react'
import { NavLink } from 'react-router'
import { Icono } from '../ui/Icono'
import { PuntoEnVivo } from './Header'
import { BotonTiendasMobile } from './MenuTiendas'
import { SECCIONES } from './navegacion'

export function BarraInferior() {
  return (
    <nav
      aria-label="Principal"
      className="lg:hidden fixed bottom-0 left-0 w-full z-50 pb-safe bg-surface-container-lowest/90 backdrop-blur-xl shadow-[0_-1px_16px_rgba(0,0,0,0.5)]"
    >
      <div className="flex justify-around items-center h-16 px-space-xs">
        {SECCIONES.filter((s) => !s.soloDesktop).map((s) => (
          <Fragment key={s.ruta}>
            <NavLink
              to={s.ruta}
              end={s.ruta === '/'}
              className={({ isActive }) =>
                `flex flex-col items-center justify-center gap-0.5 min-w-[60px] min-h-[44px] transition-colors ${
                  isActive ? 'text-primary-container font-semibold' : 'text-outline hover:text-on-surface'
                }`
              }
            >
              <span className="relative flex items-center justify-center">
                <Icono nombre={s.icono} className="text-[22px]" />
                {s.enVivo && <PuntoEnVivo className="absolute -top-0.5 -right-0.5 w-2 h-2" />}
              </span>
              <span className="font-label-sm text-label-sm tracking-widest uppercase">{s.etiqueta}</span>
            </NavLink>
            {s.ruta === '/' && <BotonTiendasMobile />}
          </Fragment>
        ))}
      </div>
    </nav>
  )
}
