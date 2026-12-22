import { useNavigate } from 'react-router'
import { mismoModo, type Modo } from '../api/sesion'
import { useCambiarModo, useModos, useSesion } from '../api/useSesion'
import { INICIO_PANEL } from './panel'

/** Cómo se ve cada modo en la lista: "Jugador", "Tienda: Card Citadel", "Juez: Antigua", "Admin". */
function nombreModo(m: Modo) {
  if (m.rol === 'JUGADOR') return 'Jugador'
  if (m.rol === 'ADMIN') return 'Admin'
  return `${m.rol === 'JUEZ' ? 'Juez' : 'Tienda'}: ${m.tienda?.nombre ?? ''}`
}

/**
 * Elegir en qué modo está la cuenta (B1): un mismo login, varios modos. Solo aparece si tiene más de uno.
 * Al cambiar, va a la primera pantalla de ese modo.
 */
export function SelectorModo({ className = '', compacto = false }: { className?: string; compacto?: boolean }) {
  const sesion = useSesion()
  const modos = useModos()
  const cambiar = useCambiarModo()
  const navegar = useNavigate()
  if (!sesion || modos.length < 2) return null
  const actual = modos.findIndex((m) => mismoModo(m, sesion))

  return (
    <label className={`flex flex-col gap-1 ${className}`}>
      <span className={compacto ? 'sr-only' : 'font-label-sm text-label-sm text-outline'}>Modo</span>
      <select
        value={actual}
        onChange={(e) => {
          const modo = modos[Number(e.target.value)]
          cambiar(modo)
          navegar(INICIO_PANEL[modo.rol])
        }}
        className={`${compacto ? 'min-h-10 bg-surface-container-high text-sm font-semibold' : 'min-h-11 bg-surface-container-low font-body-md text-body-md'} w-full text-on-surface px-3 border-0 focus:outline-2 focus:outline-primary`}
      >
        {modos.map((m, i) => (
          <option key={`${m.rol}-${m.tienda?.id ?? ''}`} value={i}>{nombreModo(m)}</option>
        ))}
      </select>
    </label>
  )
}
