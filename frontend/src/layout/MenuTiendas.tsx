// Menú "Tiendas": abre las tres tablas por tienda. La tienda con un evento en curso lleva el punto de "en vivo".
// - MenuTiendas: botón de la navbar de escritorio, a la derecha de "Inicio".
// - BotonTiendasMobile: ítem de la barra inferior mobile; el menú se abre hacia arriba.
// Estilo del menú: Tier 2 de DESIGN.md (Floating Crest: #181820 con borde #3f3f46).

import { Link, useLocation } from 'react-router'
import { useEventosEnCurso, useTiendas, useTiendasActivas } from '../api/consultas'
import { Icono } from '../ui/Icono'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'
import { heraldica } from '../ui/tiendas'
import { useDesplegable } from './useDesplegable'

const ESTILO_MENU = 'bg-[#181820] border border-[#3f3f46] shadow-[0_8px_24px_rgba(0,0,0,0.6)] py-1 z-50'

export function MenuTiendas() {
  const menu = useDesplegable()
  const activo = useLocation().pathname.startsWith('/tiendas/')

  return (
    <div ref={menu.contenedor} className="relative">
      <button
        ref={menu.boton}
        type="button"
        {...menu.propsBoton}
        onClick={menu.alternar}
        className={`font-label-md text-label-md uppercase tracking-wider flex items-center gap-0.5 transition-colors ${
          activo || menu.abierto ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
        }`}
      >
        Tiendas
        <Icono nombre="expand_more" className={`text-[18px] transition-transform ${menu.abierto ? 'rotate-180' : ''}`} />
      </button>
      {menu.abierto && (
        <div id={menu.idMenu} className={`absolute left-1/2 -translate-x-1/2 top-full mt-5 w-64 ${ESTILO_MENU}`}>
          <ListaTiendas alElegir={menu.cerrar} />
        </div>
      )}
    </div>
  )
}

export function BotonTiendasMobile() {
  const menu = useDesplegable()
  const activo = useLocation().pathname.startsWith('/tiendas/')

  return (
    <div ref={menu.contenedor} className="flex justify-center">
      <button
        ref={menu.boton}
        type="button"
        {...menu.propsBoton}
        onClick={menu.alternar}
        className={`flex flex-col items-center justify-center gap-0.5 min-w-[60px] min-h-[44px] transition-colors ${
          activo || menu.abierto ? 'text-primary-container font-semibold' : 'text-outline hover:text-on-surface'
        }`}
      >
        <Icono nombre="storefront" className="text-[22px]" />
        <span className="font-label-sm text-label-sm tracking-widest uppercase">Tiendas</span>
      </button>
      {menu.abierto && (
        // Encima de la barra inferior (h-16) y de las áreas seguras del iPhone
        <div id={menu.idMenu} className={`fixed left-margin right-margin bottom-[calc(4.5rem+env(safe-area-inset-bottom))] ${ESTILO_MENU}`}>
          <ListaTiendas alElegir={menu.cerrar} />
        </div>
      )}
    </div>
  )
}

function ListaTiendas({ alElegir }: { alElegir: () => void }) {
  const { data: tiendas = [] } = useTiendas()
  const { data: activas = [] } = useTiendasActivas()
  const nuevas = activas.filter((t) => !t.enTorneo)
  const { data: enCurso = [] } = useEventosEnCurso()
  const { pathname } = useLocation()
  const enVivo = new Set(enCurso.map((f) => f.tiendaId))

  return (
    <nav aria-label="Tablas por tienda">
      <span className="block px-4 pt-2 pb-1 font-label-sm text-label-sm uppercase tracking-widest text-outline">
        Tablas por tienda
      </span>
      <ul>
        {tiendas.map((t) => {
          const h = heraldica(t.regla)
          const actual = pathname === `/tiendas/${t.id}`
          return (
            <li key={t.id}>
              <Link
                to={`/tiendas/${t.id}`}
                aria-current={actual ? 'page' : undefined}
                onClick={alElegir}
                className={`flex items-center justify-between gap-space-sm px-4 py-3 border-l-2 transition-colors ${
                  actual ? `bg-surface-container-high ${h.borde}` : 'border-transparent hover:bg-surface-container hover:border-outline-variant'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <LogoTienda regla={t.regla} className="h-7 w-7" />
                  <span className="flex flex-col min-w-0">
                    <span className="font-title-md text-title-md text-on-surface truncate">{t.nombre}</span>
                    <span className={`h-0.5 w-6 ${h.barra}`} />
                  </span>
                </span>
                {enVivo.has(t.id) && (
                  <span className="flex items-center gap-1.5 shrink-0 font-label-sm text-label-sm uppercase tracking-widest text-primary-container">
                    <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse shadow-[0_0_8px_#ff6b2b]" />
                    En vivo
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
      {nuevas.length > 0 && (
        <>
          <span className="block px-4 pt-3 pb-1 border-t border-surface-container font-label-sm text-label-sm uppercase tracking-widest text-outline">
            Más tiendas
          </span>
          <ul aria-label="Más tiendas">
            {nuevas.map((t) => (
              <li key={t.id}>
                <Link to={`/tiendas/${t.id}`} onClick={alElegir}
                  aria-current={pathname === `/tiendas/${t.id}` ? 'page' : undefined}
                  className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-container aria-[current=page]:bg-surface-container-high">
                  <LogoTienda regla={t.regla} subido={urlLogo(t)} className="h-6 w-6" />
                  <span className="flex flex-col min-w-0">
                    <span className="font-body-md text-body-md text-on-surface truncate">{t.nombre}</span>
                    {(t.ciudad ?? t.provincia) && (
                      <span className="font-body-sm text-body-sm text-outline truncate">{t.ciudad ?? t.provincia}</span>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      <Link to="/tiendas/registrar" onClick={alElegir}
        className="flex items-center gap-2 px-4 py-3 border-t border-surface-container font-body-md text-body-md text-secondary hover:bg-surface-container">
        <Icono nombre="add_business" className="text-[20px]" /> ¿Tenés una tienda? Registrala
      </Link>
    </nav>
  )
}
