import type { Regla } from '../api/tipos'
import { heraldica } from './tiendas'

/**
 * Logo de la tienda: el que subió el admin, el de las del torneo, o el punto de su color.
 * Decorativo: el nombre va siempre al lado.
 */
export function LogoTienda({ regla, subido, className = 'h-6 w-6' }: {
  regla: Regla | null | undefined
  subido?: string | null
  className?: string
}) {
  const logo = subido ?? heraldica(regla).logo
  if (!logo) return <span aria-hidden="true" className={`rounded-full ${heraldica(regla).punto} ${className}`} />
  return <img src={logo} alt="" className={`object-contain shrink-0 ${className}`} loading="lazy" />
}
