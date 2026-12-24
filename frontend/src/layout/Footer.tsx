// Footer, solo en la compu: en el celular ese lugar es de la barra de abajo.

import { Link } from 'react-router'

const ENLACE = 'text-primary underline hover:text-primary-fixed'

export function Footer() {
  return (
    <footer className="hidden lg:block w-full bg-surface-container-lowest border-t border-surface-container-highest py-6">
      <div className="contenedor flex items-center justify-between gap-space-lg font-body-sm text-body-sm">
        <span className="text-outline">Lairen: La Historia, Argentina y Uruguay</span>
        {/* shortcut: los dos van al sitio oficial, cambiarlos cuando haya una página de reglas y otra de contacto */}
        <span className="flex gap-6">
          <Link to="/terminos" className={ENLACE}>Términos</Link>
          <Link to="/privacidad" className={ENLACE}>Privacidad</Link>
          <a href="https://lairentcg.com.ar" target="_blank" rel="noopener noreferrer" className={ENLACE}>Reglas</a>
          <a href="https://lairentcg.com.ar" target="_blank" rel="noopener noreferrer" className={ENLACE}>Contacto</a>
        </span>
      </div>
    </footer>
  )
}
