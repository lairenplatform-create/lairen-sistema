import { Link } from 'react-router'
import { Icono } from './Icono'

/** El botón dorado de volver, arriba de las pantallas de detalle. */
export function Volver({ to, children = 'Volver' }: { to: string; children?: string }) {
  return (
    <Link to={to} className="self-start inline-flex items-center gap-2 min-h-11 pl-3.5 pr-4.5 border-[1.5px] border-primary rounded-l-full bg-gradient-to-r from-secondary-container to-[#241a0b] text-primary-fixed font-bold hover:brightness-125">
      <Icono nombre="arrow_back" className="text-[18px]" /> {children}
    </Link>
  )
}
