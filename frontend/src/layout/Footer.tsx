// Footer.

import { Link } from 'react-router'
import { useTiendas } from '../api/consultas'
import { Icono } from '../ui/Icono'

export function Footer() {
  return (
    <footer className="w-full bg-surface-container-lowest border-t border-surface-container-highest py-space-lg">
      <div className="contenedor flex flex-col md:flex-row items-center justify-between gap-space-lg">
        <div className="flex flex-col sm:flex-row items-center gap-space-md text-center sm:text-left">
          <EstadoServidor />
        </div>
        <div className="flex items-center gap-space-lg">
          <span className="font-body-sm text-body-sm text-outline">Lairen: La Historia, Argentina y Uruguay</span>
          <Link
            to="/admin"
            className="font-label-sm text-label-sm text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1"
          >
            Panel admin <Icono nombre="lock" className="text-[14px]" />
          </Link>
        </div>
      </div>
    </footer>
  )
}

/** Si la consulta más liviana (tiendas) respondió, el back está despierto. */
function EstadoServidor() {
  const { isSuccess, isError } = useTiendas()
  const [color, texto] = isSuccess
    ? ['bg-secondary', 'Servidor activo']
    : isError
      ? ['bg-error', 'Servidor sin respuesta']
      : ['bg-outline animate-pulse', 'Conectando…']
  return (
    <div className="flex items-center gap-2">
      <span className={`w-2 h-2 rounded-full ${color}`} />
      <span className="font-label-sm text-label-sm text-on-surface-variant">{texto}</span>
    </div>
  )
}
