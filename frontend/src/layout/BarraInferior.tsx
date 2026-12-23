// Barra inferior del celular: las secciones y, al final, mi usuario (o entrar).

import { NavLink, useLocation } from 'react-router'
import { useSesion } from '../api/useSesion'
import { Icono } from '../ui/Icono'
import { esDeLigas, SECCIONES } from './navegacion'
import { INICIO_PANEL } from './panel'

export function BarraInferior() {
  const sesion = useSesion()
  const { pathname } = useLocation()
  const items = [...SECCIONES, { ruta: sesion ? INICIO_PANEL[sesion.rol] : '/entrar', etiqueta: 'Usuario', icono: 'person' }]
  return (
    <nav aria-label="Principal" className="lg:hidden fixed bottom-0 left-0 w-full z-50 pb-safe bg-surface-container-lowest border-t border-surface-container-highest">
      <div className="grid grid-cols-5 h-16">
        {items.map((s) => (
          <NavLink key={s.etiqueta} to={s.ruta} end={s.ruta === '/'}
            className={({ isActive }) => `flex flex-col items-center justify-center gap-0.5 transition-colors ${isActive || (s.ruta === '/ligas' && esDeLigas(pathname)) ? 'text-primary' : 'text-outline hover:text-on-surface'}`}>
            <Icono nombre={s.icono} className="text-[22px]" />
            <span className="font-label-sm text-label-sm">{s.etiqueta}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
