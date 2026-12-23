// Header público. Compu: marca, buscador, secciones y mi usuario. Celular: marca, lupa y mi usuario.

import { useState, type FormEvent } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import { useMiCuenta } from '../api/consultas'
import { useSesion } from '../api/useSesion'
import { FotoPerfil } from '../ui/FotoPerfil'
import { Icono } from '../ui/Icono'
import { esDeLigas, SECCIONES } from './navegacion'
import { INICIO_PANEL } from './panel'

const MODO = { JUGADOR: 'Modo jugador', TIENDA: 'Modo tienda', JUEZ: 'Modo juez', ADMIN: 'Modo admin' }

export function Header() {
  const { pathname } = useLocation()
  return (
    <header className="fixed top-0 left-0 w-full z-50 pt-safe bg-surface-container-lowest">
      <div className="contenedor h-16 md:h-20 flex items-center justify-between gap-3 md:gap-7">
        <Link to="/" className="flex items-center gap-2.5 min-w-max" aria-label="Lairen La Historia, inicio">
          <img src="/lairen.webp" alt="" className="h-10 md:h-[54px] w-auto" />
          {/* las letras del logo, recortadas de lairen.webp: no hay una fuente igual */}
          <img src="/lairen-letras.webp" alt="" className="h-8 md:h-11 w-auto" />
        </Link>
        <BuscadorHeader />
        <nav aria-label="Principal" className="hidden lg:flex items-center gap-6">
          {SECCIONES.map((s) => (
            <NavLink key={s.ruta} to={s.ruta} end={s.ruta === '/'}
              className={({ isActive }) => `font-label-md text-label-md leading-[44px] uppercase transition-colors ${isActive || (s.ruta === '/ligas' && esDeLigas(pathname)) ? 'text-primary' : 'text-on-surface-variant hover:text-on-surface'}`}>
              {s.etiqueta}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link to="/buscar" aria-label="Buscar" className="md:hidden w-11 h-11 grid place-items-center text-on-surface-variant hover:text-on-surface">
            <Icono nombre="search" className="text-[22px]" />
          </Link>
          <MiUsuario />
        </div>
      </div>
    </header>
  )
}

/** "Entrar" sin sesión; con sesión, mi nombre y el modo en el que estoy (jugador: mi cuenta; los demás: su panel). */
function MiUsuario() {
  const sesion = useSesion()
  const foto = useMiCuenta({ enabled: sesion?.rol === 'JUGADOR' }).data?.foto
  if (!sesion) {
    return (
      <Link to="/entrar" className="inline-flex items-center min-h-11 px-3 md:px-5 md:bg-surface-container-high text-primary md:text-on-surface hover:bg-surface-container-highest font-label-md text-label-md uppercase">
        Entrar
      </Link>
    )
  }
  const nombre = sesion.nombre ?? sesion.usuario ?? ''
  return (
    <Link to={INICIO_PANEL[sesion.rol]} aria-label={sesion.rol === 'JUGADOR' ? 'Mi cuenta' : 'Ir al panel'}
      className="flex items-center gap-2.5 min-h-11 md:pl-1.5 md:pr-3.5 md:bg-surface-container-low hover:bg-surface-container-high transition-colors">
      <FotoPerfil foto={foto} nombre={nombre} className="w-8 h-8 bg-surface-container-high text-primary font-headline-sm text-[19px] border-b-2 border-primary md:border-0" />
      <span className="hidden md:block font-body-sm text-body-sm leading-4 text-on-surface">
        <span className="block max-w-32 truncate">{nombre}</span>
        <span className="text-label-sm text-outline">{MODO[sesion.rol]}</span>
      </span>
    </Link>
  )
}

function BuscadorHeader() {
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const [texto, setTexto] = useState('')

  if (pathname === '/buscar') return <div className="hidden md:block flex-1" /> // la pantalla ya tiene su buscador

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    navegar(`/buscar${texto.trim() ? `?q=${encodeURIComponent(texto.trim())}` : ''}`)
    setTexto('')
  }

  return (
    <form role="search" onSubmit={enviar} className="hidden md:block flex-1 max-w-[340px]">
      <label className="relative flex items-center w-full">
        <span className="sr-only">Buscar jugadores, tiendas o eventos</span>
        <Icono nombre="search" className="absolute left-3 text-outline text-[18px] pointer-events-none" />
        <input
          type="search"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Buscar jugador, tienda o evento"
          className="w-full h-11 bg-surface-container-low text-on-surface placeholder:text-outline font-body-sm text-body-sm pl-10 pr-3 outline-none focus:outline-2 focus:outline-primary"
        />
      </label>
    </form>
  )
}
