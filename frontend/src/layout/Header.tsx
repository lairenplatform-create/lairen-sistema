// Header público. Desktop: design/stitch/inicio_tabla_general (logo, buscador, nav), con el menú "Tiendas"
// en lugar de las chips de tiendas. Mobile: título centrado, sin lupa (el buscador está en la barra inferior).

import { Fragment, useState, type FormEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { useFechasEnCurso } from '../api/consultas'
import { useSesion } from '../api/useSesion'
import { INICIO_PANEL } from './panel'
import { Icono } from '../ui/Icono'
import { MenuTiendas } from './MenuTiendas'
import { SECCIONES, TEMPORADA } from './navegacion'

export function Header() {
  return (
    <header className="fixed top-0 left-0 w-full z-50 pt-safe bg-surface-container-lowest/90 backdrop-blur-md shadow-[0_1px_8px_rgba(0,0,0,0.6)]">
      <HeaderMobile />
      <HeaderDesktop />
    </header>
  )
}

function Marca({ centrada = false }: { centrada?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-space-sm min-w-max" aria-label="Torneo Entretienda, inicio">
      <img src="/lairen.webp" alt="" className={`w-auto shrink-0 drop-shadow-[0_0_8px_rgba(251,191,36,0.25)] ${centrada ? 'h-11' : 'h-14'}`} />
      {/* El ancho lo marca el título; el subtítulo (w-0 min-w-full) se estira hasta ese mismo ancho, justificado */}
      <span className="inline-flex flex-col w-max">
        <span className="font-headline-sm text-headline-sm text-primary tracking-wide leading-none whitespace-nowrap">
          Torneo Entretienda
        </span>
        <span className="block w-0 min-w-full mt-1 font-label-sm text-label-sm uppercase tracking-[0.04em] text-outline whitespace-nowrap [text-align:justify] [text-align-last:justify]">
          {TEMPORADA} • Entretienda
        </span>
      </span>
    </Link>
  )
}

/** Mobile: solo el título, centrado. El buscador está en la barra inferior. */
function HeaderMobile() {
  return (
    <div className="md:hidden h-16 px-margin flex items-center justify-center relative">
      <Marca centrada />
      <div className="absolute right-margin top-1/2 -translate-y-1/2"><BotonSesion compacto /></div>
    </div>
  )
}

function HeaderDesktop() {
  return (
    <div className="hidden md:flex h-20 contenedor items-center justify-between gap-space-md">
      <Marca />
      <BuscadorHeader />
      <nav aria-label="Principal" className="hidden lg:flex items-center gap-space-lg">
        {SECCIONES.filter((s) => !s.soloMobile).map((s) => (
          <Fragment key={s.ruta}>
            <NavLink
              to={s.ruta}
              end={s.ruta === '/'}
              className={({ isActive }) =>
                `font-label-md text-label-md uppercase tracking-wider flex items-center gap-1.5 transition-colors ${
                  isActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
                }`
              }
            >
              {s.enVivo && <PuntoEnVivo />}
              {s.etiqueta}
            </NavLink>
            {/* "Tiendas" va justo a la derecha de "Inicio" */}
            {s.ruta === '/' && <MenuTiendas />}
          </Fragment>
        ))}
      </nav>
      <BotonSesion />
    </div>
  )
}

/** "Entrar" sin sesión; con sesión, el nombre (jugador: su cuenta; tienda, juez o admin: su panel). */
function BotonSesion({ compacto = false }: { compacto?: boolean }) {
  const sesion = useSesion()
  const destino = sesion ? INICIO_PANEL[sesion.rol] : '/entrar'
  const texto = !sesion ? 'Entrar' : sesion.rol === 'JUGADOR' ? sesion.usuario ?? 'Mi cuenta' : 'Panel'
  const etiqueta = !sesion ? 'Entrar' : sesion.rol === 'JUGADOR' ? 'Mi cuenta' : 'Ir al panel'
  return (
    <Link to={destino} aria-label={compacto || sesion ? etiqueta : undefined} title={etiqueta}
      className="flex items-center gap-1.5 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-primary transition-colors min-w-max">
      <Icono nombre={sesion ? 'account_circle' : 'login'} className={compacto ? 'text-[26px]' : 'text-[20px]'} />
      {!compacto && <span className="max-w-[10rem] truncate">{texto}</span>}
    </Link>
  )
}

function BuscadorHeader() {
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const [texto, setTexto] = useState('')

  if (pathname === '/buscar') return <div className="flex-1" /> // la pantalla ya tiene su buscador

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    navegar(`/buscar${texto.trim() ? `?q=${encodeURIComponent(texto.trim())}` : ''}`)
    setTexto('')
  }

  return (
    <form role="search" onSubmit={enviar} className="flex-1 max-w-md mx-space-sm">
      <label className="relative flex items-center w-full">
        <span className="sr-only">Buscar jugador</span>
        <Icono nombre="search" className="absolute left-3 text-outline text-[18px] pointer-events-none" />
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar jugador..."
          className="w-full bg-surface-container-lowest text-on-surface placeholder:text-outline font-body-sm text-body-sm pl-9 pr-3 py-2 border border-transparent outline-none focus:bg-surface-container focus:border-secondary transition-colors"
        />
      </label>
    </form>
  )
}

/** Punto naranja de "en vivo": late solo si hay una fecha en curso. */
export function PuntoEnVivo({ className = 'w-2 h-2' }: { className?: string }) {
  const { data } = useFechasEnCurso()
  const hayEnVivo = (data?.length ?? 0) > 0
  return (
    <span
      aria-hidden="true"
      className={`${className} rounded-full ${hayEnVivo ? 'bg-primary-container animate-pulse' : 'bg-outline-variant'}`}
    />
  )
}
