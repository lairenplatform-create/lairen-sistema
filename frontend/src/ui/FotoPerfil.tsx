import { API_URL } from '../api/cliente'
import { inicial } from './formato'

/** La foto de un jugador, o su inicial si no tiene. El tamaño y la forma van en className. */
export function FotoPerfil({ foto, nombre, className }: { foto: string | null | undefined; nombre: string; className: string }) {
  return (
    <span aria-hidden="true" className={`flex-none grid place-items-center overflow-hidden ${className}`}>
      {foto ? <img src={API_URL + foto} alt="" className="w-full h-full object-cover" /> : inicial(nombre)}
    </span>
  )
}

/** La forma de arco del perfil. */
export const ARCO = 'border-[1.5px] border-primary/60 rounded-t-full bg-[radial-gradient(80%_60%_at_50%_100%,#4a3813,#17130c)] font-headline-lg font-semibold text-primary'
