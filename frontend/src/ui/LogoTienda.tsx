import type { Regla } from '../api/tipos'
import { Icono } from './Icono'
import { heraldica } from './tiendas'

/**
 * Logo de la tienda: el que subió el admin, el de las del torneo, o el dibujo de un local.
 * Decorativo: el nombre va siempre al lado.
 */
export function LogoTienda({ regla, subido, className = 'h-6 w-6' }: {
  regla: Regla | null | undefined
  subido?: string | null
  className?: string
}) {
  const logo = subido ?? heraldica(regla).logo
  if (!logo) {
    return (
      <span aria-hidden="true" className={`grid place-items-center shrink-0 [container-type:size] bg-surface-container-high text-outline ${className}`}>
        <Icono nombre="storefront" className="text-[60cqmin]" />
      </span>
    )
  }
  return <img src={logo} alt="" className={`object-contain shrink-0 ${className}`} loading="lazy" />
}

/** El logo adentro de un arco dorado, como en las tarjetas y la página de cada tienda. */
export function ArcoTienda({ grande = false, regla, subido }: { grande?: boolean; regla: Regla | null | undefined; subido?: string | null }) {
  return (
    <span className={`flex-none grid place-items-center border-[1.5px] border-primary/60 rounded-t-full bg-[radial-gradient(80%_60%_at_50%_100%,#4a3813,#17130c)] ${
      grande ? 'w-32 h-40 md:w-42 md:h-[206px]' : 'w-20 h-24 md:w-24 md:h-[118px]'
    }`}>
      <LogoTienda regla={regla} subido={subido} className={`!bg-transparent ${grande ? 'h-22 w-22 md:h-30 md:w-30' : 'h-14 w-14 md:h-17 md:w-17'}`} />
    </span>
  )
}
