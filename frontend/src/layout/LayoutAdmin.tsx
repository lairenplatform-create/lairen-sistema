// Marco de los paneles (tienda, juez y admin): el mismo header y la misma barra de abajo que la parte pública,
// con las secciones de cada modo.

import { useEffect, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { Pantalla } from './Pantalla'
import type { Tarea } from '../api/permisos'
import { useEventosDeMiTienda } from '../api/consultas'
import type { EventoDeTienda, Rol } from '../api/tipos'
import { INICIO_PANEL } from './panel'
import { useCambiarModo, useModos, useModosAlDia, usePuede, useSalir, useSesion } from '../api/useSesion'
import { Footer } from './Footer'
import { EN_MI_CUENTA } from '../paginas/cuenta/hojas'
import { Icono } from '../ui/Icono'

interface Seccion { ruta: string; etiqueta: string; icono: string; /** Solo se marca en esa ruta justa. */ end?: boolean }

const SECCIONES_ADMIN: Seccion[] = [
  { ruta: '/admin/pendientes', etiqueta: 'Pendientes', icono: 'inbox' },
  { ruta: '/admin/eventos', etiqueta: 'Eventos', icono: 'event_available' },
  { ruta: '/admin/tiendas', etiqueta: 'Tiendas', icono: 'storefront' },
  { ruta: '/admin/jugadores', etiqueta: 'Jugadores', icono: 'group' },
]

/** Las del equipo de una tienda: cada una se ve si el rol puede hacer su tarea (B2). */
const SECCIONES_TIENDA: (Seccion & { tarea: Tarea })[] = [
  { ruta: '/admin/tienda/resumen', etiqueta: 'Resumen', icono: 'home', tarea: 'EVENTOS' },
  { ruta: '/admin/tienda/eventos', etiqueta: 'Eventos', icono: 'calendar_today', tarea: 'EL_DIA' },
  { ruta: '/admin/tienda/estadisticas', etiqueta: 'Estadísticas', icono: 'monitoring', tarea: 'EL_DIA' },
  { ruta: '/admin/tienda/ligas', etiqueta: 'Ligas', icono: 'emoji_events', tarea: 'EVENTOS' },
  { ruta: '/admin/tienda/pagina', etiqueta: 'Mi página', icono: 'description', tarea: 'PAGINA' },
  { ruta: '/admin/tienda/equipo', etiqueta: 'Equipo', icono: 'group', tarea: 'EL_DIA' },
]

/** Entretienda y Clasificados se abren desde Eventos. */
const esDeEventos = (ruta: string, pathname: string) => ruta === '/admin/eventos' && /^\/admin\/(entretienda|clasificados)/.test(pathname)

/** Las del juez: "En curso" va derecho al evento que se juega (con varios, al que está mirando). */
function seccionesDelJuez(vivo: EventoDeTienda | undefined, pathname: string): Seccion[] {
  const enCurso = vivo ? `/admin/tienda/eventos/${vivo.id}` : '/admin/tienda/en-curso'
  return [
    { ruta: '/admin/tienda/eventos', etiqueta: 'Mis eventos', icono: 'calendar_today', end: `${pathname}/`.startsWith(`${enCurso}/`) },
    { ruta: enCurso, etiqueta: 'En curso', icono: 'gavel' },
  ]
}

/** Solo deja pasar con sesión del panel (admin, tienda o juez); si no, manda al login y vuelve después. */
export function RutaProtegida() {
  const sesion = useSesion()
  const { pathname } = useLocation()
  if (!sesion) return <Navigate to="/admin/login" replace state={{ volverA: pathname }} />
  if (sesion.rol === 'JUGADOR') return <PasarDeModo roles={pathname.startsWith('/admin/tienda') ? ['TIENDA', 'JUEZ'] : ['ADMIN']} />
  return <LayoutAdmin />
}

/**
 * Entró al panel en otro modo (el link de un mail): pasa solo al que hace falta, y si no lo tiene va a su inicio.
 * shortcut: con varias tiendas elige la primera, hasta que los links digan de cuál son.
 */
function PasarDeModo({ roles }: { roles: Rol[] }) {
  const sesion = useSesion()
  const modo = useModos().find((m) => roles.includes(m.rol))
  const cambiar = useCambiarModo()
  useEffect(() => { if (modo) cambiar(modo) }, [modo, cambiar])
  return modo ? null : <Navigate to={INICIO_PANEL[sesion?.rol ?? 'JUGADOR']} replace />
}

/** Las secciones de unos roles: con otro rol, pasa de modo o manda a su propio panel. */
export function SoloRol({ roles }: { roles: Rol[] }) {
  const sesion = useSesion()
  if (sesion && !roles.includes(sesion.rol)) return <PasarDeModo roles={roles} />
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
  const deTienda = sesion?.rol === 'TIENDA' || sesion?.rol === 'JUEZ'
  const esJuez = sesion?.rol === 'JUEZ'
  const puedePagina = usePuede('PAGINA')
  const { pathname } = useLocation()
  const vivos = (useEventosDeMiTienda({ enabled: esJuez }).data ?? []).filter((e) => e.estado === 'EN_CURSO')
  const vivo = vivos.find((e) => `${pathname}/`.startsWith(`/admin/tienda/eventos/${e.id}/`)) ?? vivos[0]
  const SECCIONES = esJuez ? seccionesDelJuez(vivo, pathname)
    : deTienda ? SECCIONES_TIENDA.filter((s) => s.tarea !== 'PAGINA' || puedePagina) : SECCIONES_ADMIN
  const modo = `Modo ${esJuez ? 'juez' : deTienda ? 'tienda' : 'admin'}`
  const quien = sesion?.nombre ?? sesion?.usuario ?? ''
  // las cuentas que solo son del panel no tienen Mi cuenta
  const conCuenta = sesion?.modos.jugador
  const inicial = <span aria-hidden="true" className="flex-none w-8 h-8 grid place-items-center max-lg:border-b-2 border-primary bg-surface-container-high font-headline-sm text-lg leading-none text-primary">{quien[0]?.toUpperCase()}</span>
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
          <nav aria-label={nombreNav} className="hidden lg:flex items-center gap-7">
            {SECCIONES.map((s) => (
              <NavLink key={s.etiqueta} to={s.ruta} end={s.end}
                className={({ isActive }) => `font-label-md text-label-md leading-[44px] uppercase whitespace-nowrap transition-colors ${isActive || esDeEventos(s.ruta, pathname) ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}>
                {s.etiqueta}
              </NavLink>
            ))}
          </nav>
          {conCuenta ? (
            <>
              <Link to={`/cuenta${EN_MI_CUENTA}`} className="hidden lg:flex items-center gap-2.5 min-h-12 px-3 bg-dorado-oscuro text-sm hover:brightness-125">
                {inicial}
                <span className="min-w-0"><strong className="block max-w-36 truncate font-semibold">{quien}</strong><span className="block text-[13px] leading-[18px] text-primary-fixed">{modo}</span></span>
              </Link>
              <Link to={`/cuenta${EN_MI_CUENTA}`} aria-label="Mi cuenta" className="lg:hidden w-11 h-11 grid place-items-center">{inicial}</Link>
            </>
          ) : (
            <button type="button" onClick={salir}
              className="flex items-center gap-1.5 min-h-11 px-2 font-label-md text-label-md uppercase text-on-surface-variant hover:text-primary transition-colors">
              <Icono nombre="logout" className="text-[18px]" /> Salir
            </button>
          )}
        </div>
        <div className="lg:hidden bg-dorado-oscuro">
          <div className="contenedor h-11 flex items-center justify-between gap-3 text-sm">
            <span>{modo}</span>
            {conCuenta && <Link to={`/cuenta${EN_MI_CUENTA}`} className="min-h-11 inline-flex items-center text-primary underline hover:text-primary-fixed">Cambiar</Link>}
          </div>
        </div>
      </header>
      <main className="flex-1 w-full pt-27 lg:pt-20 bg-[radial-gradient(60%_420px_at_30%_80px,#241c0d,#131318)]">
        <div className="contenedor pt-5 pb-8 md:pt-10 md:pb-16"><Pantalla /></div>
      </main>
      <div className="pb-16 lg:pb-0"><Footer /></div>
      <nav aria-label={nombreNav} className="lg:hidden fixed bottom-0 left-0 w-full z-50 pb-safe bg-surface-container-lowest border-t border-surface-container-highest">
        <div className="grid grid-flow-col auto-cols-fr h-16">
          {SECCIONES.map((s) => (
            <NavLink key={s.etiqueta} to={s.ruta} end={s.end}
              className={({ isActive }) => `min-w-0 flex flex-col items-center justify-center gap-0.5 transition-colors ${isActive || esDeEventos(s.ruta, pathname) ? 'text-primary' : 'text-outline hover:text-on-surface'}`}>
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
