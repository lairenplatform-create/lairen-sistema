// Marco de los paneles (tienda, juez y admin): el mismo header y la misma barra de abajo que la parte pública,
// con las secciones de cada modo.

import type { ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router'
import type { Tarea } from '../api/permisos'
import type { Rol } from '../api/tipos'
import { INICIO_PANEL } from './panel'
import { useModos, useModosAlDia, usePuede, useSalir, useSesion } from '../api/useSesion'
import { Footer } from './Footer'
import { SelectorModo } from './SelectorModo'
import { Icono } from '../ui/Icono'

const SECCIONES_ADMIN = [
  { ruta: '/admin/eventos', etiqueta: 'Eventos', icono: 'event_available' },
  { ruta: '/admin/entretienda', etiqueta: 'Entretienda', icono: 'leaderboard' },
  { ruta: '/admin/jugadores', etiqueta: 'Jugadores', icono: 'group' },
  { ruta: '/admin/usuarios', etiqueta: 'Equipos', icono: 'manage_accounts' },
  { ruta: '/admin/tiendas', etiqueta: 'Tiendas', icono: 'storefront' },
  { ruta: '/admin/ligas', etiqueta: 'Ligas', icono: 'emoji_events' },
]

/** Las del equipo de una tienda: cada una se ve si el rol puede hacer su tarea (B2). */
const SECCIONES_TIENDA: { ruta: string; etiqueta: string; icono: string; tarea: Tarea }[] = [
  { ruta: '/admin/tienda/resumen', etiqueta: 'Resumen', icono: 'home', tarea: 'EVENTOS' },
  { ruta: '/admin/tienda/eventos', etiqueta: 'Eventos', icono: 'event_available', tarea: 'EL_DIA' },
  { ruta: '/admin/tienda/estadisticas', etiqueta: 'Estadísticas', icono: 'monitoring', tarea: 'EL_DIA' },
  { ruta: '/admin/tienda/ligas', etiqueta: 'Ligas', icono: 'emoji_events', tarea: 'EVENTOS' },
  { ruta: '/admin/tienda/pagina', etiqueta: 'Mi página', icono: 'storefront', tarea: 'PAGINA' },
  { ruta: '/admin/tienda/equipo', etiqueta: 'Equipo', icono: 'groups', tarea: 'EL_DIA' },
]

/** Solo deja pasar con sesión del panel (admin, tienda o juez); si no, manda al login y vuelve después. */
export function RutaProtegida() {
  const sesion = useSesion()
  const { pathname } = useLocation()
  if (!sesion) return <Navigate to="/admin/login" replace state={{ volverA: pathname }} />
  if (sesion.rol === 'JUGADOR') return <Navigate to={INICIO_PANEL.JUGADOR} replace />
  return <LayoutAdmin />
}

/** Las secciones de unos roles: con otro rol, manda a su propio panel. */
export function SoloRol({ roles }: { roles: Rol[] }) {
  const sesion = useSesion()
  if (sesion && !roles.includes(sesion.rol)) return <Navigate to={INICIO_PANEL[sesion.rol]} replace />
  return <Outlet />
}

/** Una sección que su rol no puede usar (por ejemplo, un juez en Ligas): vuelve a los eventos. */
export function SoloSiPuede({ tarea, children }: { tarea: Tarea; children: ReactNode }) {
  return usePuede(tarea) ? children : <Navigate to="/admin/tienda/eventos" replace />
}

/** /admin a secas: al panel que le toca. */
export function InicioPanel() {
  const sesion = useSesion()
  return <Navigate to={INICIO_PANEL[sesion?.rol ?? 'ADMIN']} replace />
}

function LayoutAdmin() {
  const sesion = useSesion()
  useModosAlDia()
  const variosModos = useModos().length > 1
  const deTienda = sesion?.rol === 'TIENDA' || sesion?.rol === 'JUEZ'
  const puedeEventos = usePuede('EVENTOS')
  const puedePagina = usePuede('PAGINA')
  const SECCIONES = deTienda
    ? SECCIONES_TIENDA.filter((s) => (s.tarea !== 'EVENTOS' || puedeEventos) && (s.tarea !== 'PAGINA' || puedePagina))
    : SECCIONES_ADMIN
  const panel = sesion?.rol === 'JUEZ' ? 'Panel de juez' : deTienda ? 'Panel de tienda' : 'Panel admin'
  const nombreNav = deTienda ? 'Tienda' : 'Admin'
  const salir = useSalir()

  return (
    <div className="min-h-dvh flex flex-col">
      <header className="fixed top-0 left-0 w-full z-50 pt-safe bg-surface-container-lowest">
        <div className="contenedor h-16 lg:h-20 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5 min-w-max" aria-label="Volver al inicio">
            <img src="/lairen.webp" alt="" className="h-10 lg:h-[54px] w-auto" />
            <img src="/lairen-letras.webp" alt="" className="h-8 xl:h-11 w-auto lg:hidden xl:block" />
          </Link>
          <nav aria-label={nombreNav} className="hidden lg:flex items-center gap-5">
            {SECCIONES.map((s) => (
              <NavLink key={s.ruta} to={s.ruta}
                className={({ isActive }) => `font-label-md text-label-md leading-[44px] uppercase whitespace-nowrap transition-colors ${isActive ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}>
                {s.etiqueta}
              </NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <SelectorModo compacto className="hidden lg:flex w-44" />
            <button type="button" onClick={salir}
              className="flex items-center gap-1.5 min-h-11 px-2 font-label-md text-label-md uppercase text-on-surface-variant hover:text-primary transition-colors">
              <Icono nombre="logout" className="text-[18px]" /> Salir
            </button>
          </div>
        </div>
        <div className="lg:hidden bg-dorado-oscuro">
          <div className="contenedor min-h-12 flex items-center justify-between gap-3 font-body-sm text-body-sm text-on-surface">
            <span className="min-w-0 truncate"><span>{panel}</span>{!variosModos && sesion?.tienda && <span className="text-on-surface-variant">, {sesion.tienda.nombre}</span>}</span>
            <SelectorModo compacto className="w-48" />
          </div>
        </div>
      </header>
      <main className="flex-1 w-full pt-28 lg:pt-20 bg-[radial-gradient(60%_420px_at_30%_80px,#241c0d,#131318)]">
        <div className="contenedor py-space-lg md:py-10"><Outlet /></div>
      </main>
      <div className="pb-16 lg:pb-0"><Footer /></div>
      <nav aria-label={nombreNav} className="lg:hidden fixed bottom-0 left-0 w-full z-50 pb-safe bg-surface-container-lowest border-t border-surface-container-highest">
        <div className="grid grid-flow-col auto-cols-fr h-16">
          {SECCIONES.map((s) => (
            <NavLink key={s.ruta} to={s.ruta}
              className={({ isActive }) => `min-w-0 flex flex-col items-center justify-center gap-0.5 transition-colors ${isActive ? 'text-primary' : 'text-outline hover:text-on-surface'}`}>
              <Icono nombre={s.icono} className="text-[22px]" />
              <span className="text-[11px] leading-4 font-semibold">{s.etiqueta}</span>
            </NavLink>
          ))}
        </div>
      </nav>
      <ScrollRestoration />
    </div>
  )
}
