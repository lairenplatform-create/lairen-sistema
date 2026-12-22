import { Link } from 'react-router'
import { CLASE_VOLVER } from './clases'
import { Icono } from './Icono'

/** El botón dorado de volver, arriba de las pantallas de detalle. */
export function Volver({ to, children = 'Volver' }: { to: string; children?: string }) {
  return (
    <Link to={to} relative="path" className={CLASE_VOLVER}>
      <Icono nombre="arrow_back" className="text-[18px]" /> {children}
    </Link>
  )
}
