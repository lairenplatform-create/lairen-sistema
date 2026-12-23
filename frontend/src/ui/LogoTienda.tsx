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
export function ArcoTienda({ grande = false, medida, sigo = false, regla, subido }: { grande?: boolean; medida?: { arco: string; logo: string }; sigo?: boolean; regla: Regla | null | undefined; subido?: string | null }) {
  return (
    <span className={`flex-none grid place-items-center border-[1.5px] rounded-t-full bg-[radial-gradient(80%_60%_at_50%_100%,#4a3813,#17130c)] ${sigo || medida ? 'border-primary' : 'border-primary/50'} ${
      medida ? medida.arco : grande ? 'w-28 h-[138px] md:w-42 md:h-[206px]' : 'w-18 h-22 md:w-24 md:h-[118px]'
    }`}>
      <LogoTienda regla={regla} subido={subido} className={`!bg-transparent ${medida ? medida.logo : grande ? 'h-20 w-20 md:h-30 md:w-30' : 'h-12.5 w-12.5 md:h-17 md:w-17'}`} />
    </span>
  )
}
