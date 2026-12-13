// Marco del panel admin: design/stitch/panel_de_administraci_n (barra lateral + header fino).
// Las secciones de Stitch (rondas, jueces...) se reemplazan por lo que el back permite hacer.
// En mobile la barra lateral pasa a pestañas arriba.

import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { api } from '../api/endpoints'
import { cerrarSesion } from '../api/sesion'
import type { Rol } from '../api/tipos'
import { INICIO_PANEL } from './panel'
import { useSesion } from '../api/useSesion'
import { Icono } from '../ui/Icono'

const SECCIONES_ADMIN = [
  { ruta: '/admin/fechas', etiqueta: 'Fechas', icono: 'event_available', ayuda: 'Premios y borrado' },
  { ruta: '/admin/semanas', etiqueta: 'Semanas', icono: 'date_range', ayuda: 'Semanas y fechas no jugadas' },
  { ruta: '/admin/jugadores', etiqueta: 'Jugadores', icono: 'group', ayuda: 'Unir y separar cuentas' },
  { ruta: '/admin/usuarios', etiqueta: 'Usuarios', icono: 'manage_accounts', ayuda: 'Tiendas y jueces' },
]

const SECCIONES_TIENDA = [
  { ruta: '/admin/tienda/fechas', etiqueta: 'Fechas', icono: 'event_available', ayuda: 'Premios y borrado' },
  { ruta: '/admin/tienda/semanas', etiqueta: 'Semanas', icono: 'date_range', ayuda: 'Pendientes y no jugadas' },
  { ruta: '/admin/tienda/estadisticas', etiqueta: 'Estadísticas', icono: 'monitoring', ayuda: 'Asistencia y jugadores' },
]

/** La tienda además elige a su juez activo; el juez no. */
const SECCIONES_SOLO_TIENDA = [
  { ruta: '/admin/tienda/jueces', etiqueta: 'Jueces', icono: 'gavel', ayuda: 'Quién arbitra' },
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

/** /admin a secas: al panel que le toca. */
export function InicioPanel() {
  const sesion = useSesion()
  return <Navigate to={INICIO_PANEL[sesion?.rol ?? 'ADMIN']} replace />
}

function LayoutAdmin() {
  const qc = useQueryClient()
  const sesion = useSesion()
  const deTienda = sesion?.rol === 'TIENDA' || sesion?.rol === 'JUEZ'
  const SECCIONES = !deTienda ? SECCIONES_ADMIN
    : sesion?.rol === 'TIENDA' ? [...SECCIONES_TIENDA, ...SECCIONES_SOLO_TIENDA] : SECCIONES_TIENDA
  const titulo = deTienda ? sesion?.tienda?.nombre ?? 'Tienda' : 'Panel Admin'
  const subtitulo = sesion?.rol === 'JUEZ' ? 'Panel de juez' : deTienda ? 'Panel de tienda' : 'Control oficial'
  const salir = () => {
    // primero se avisa al back (con el token todavía guardado) y se cierra acá sin esperar la respuesta:
    // si el back no contesta (dormido, sin conexión), la sesión se cierra igual en el navegador
    api.logout().catch(() => {})
    cerrarSesion()
    qc.clear()
  }

  return (
    <div className="min-h-dvh">
      <aside className="hidden lg:flex fixed left-0 top-0 h-full w-64 bg-surface-container-lowest z-50 flex-col pt-6 pb-6">
        <div className="px-6 mb-8 flex items-center gap-space-sm">
          <img src="/lairen.webp" alt="" className="h-10 w-auto" />
          <div className="flex flex-col">
            <span className="font-headline-sm text-headline-sm text-primary tracking-wide leading-none">{titulo}</span>
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline mt-1">{subtitulo}</span>
          </div>
        </div>
        <nav aria-label={deTienda ? 'Tienda' : 'Admin'} className="flex-1 px-3 space-y-1">
          {SECCIONES.map((s) => (
            <NavLink
              key={s.ruta}
              to={s.ruta}
              className={({ isActive }) =>
                `flex items-center px-4 py-2.5 transition-all ${
                  isActive
                    ? 'bg-surface-container-high text-primary font-bold'
                    : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                }`
              }
            >
              <Icono nombre={s.icono} className="mr-3" />
              <span className="flex flex-col">
                <span className="font-body-md text-body-md">{s.etiqueta}</span>
                <span className="font-body-sm text-body-sm text-outline font-normal">{s.ayuda}</span>
              </span>
            </NavLink>
          ))}
        </nav>
        <div className="px-4 pt-4">
          <Link
            to="/"
            className="flex items-center px-3 py-2 text-on-surface-variant hover:text-on-surface transition-colors font-label-md text-label-md uppercase"
          >
            <Icono nombre="arrow_back" className="mr-2 text-[18px]" />
            Volver al torneo
          </Link>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="fixed top-0 left-0 lg:left-64 right-0 z-40 pt-safe bg-surface-container-lowest/90 backdrop-blur-md">
          <div className="h-16 flex items-center justify-between px-margin lg:px-8">
            <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
              <span className="lg:hidden">{deTienda ? titulo : 'Panel admin'}</span>
              <span className="hidden lg:inline">Torneo Entretienda Lairen • {deTienda ? `Panel de ${titulo}` : 'Panel admin'}</span>
            </span>
            <div className="flex items-center gap-space-md">
              <Link to="/" className="lg:hidden text-on-surface-variant hover:text-on-surface" aria-label="Volver al torneo">
                <Icono nombre="home" />
              </Link>
              <button
                type="button"
                onClick={salir}
                className="flex items-center gap-1 font-label-md text-label-md uppercase text-on-surface-variant hover:text-primary transition-colors"
              >
                <Icono nombre="logout" className="text-[18px]" /> Salir
              </button>
            </div>
          </div>
          <nav aria-label={deTienda ? 'Tienda' : 'Admin'} className="lg:hidden flex gap-1 px-margin pb-2 overflow-x-auto">
            {SECCIONES.map((s) => (
              <NavLink
                key={s.ruta}
                to={s.ruta}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-1.5 font-label-md text-label-md uppercase whitespace-nowrap ${
                    isActive ? 'bg-primary-container text-on-primary' : 'bg-surface-container-low text-on-surface-variant'
                  }`
                }
              >
                <Icono nombre={s.icono} className="text-[16px]" /> {s.etiqueta}
              </NavLink>
            ))}
          </nav>
        </header>
        <main className="pt-28 lg:pt-16 min-h-dvh w-full px-margin lg:px-8 py-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
