import { useState } from 'react'
import { useNavigate } from 'react-router'
import { mismoModo, type Modo } from '../api/sesion'
import { useCambiarModo, useModos, useSesion } from '../api/useSesion'
import { BOTON_SECUNDARIO } from '../ui/clases'
import { INICIO_PANEL } from './panel'

/** Cómo se ve cada modo en la lista: "Jugador", "Tienda: Card Citadel", "Juez: Antigua", "Admin". */
function nombreModo(m: Modo) {
  if (m.rol === 'JUGADOR') return 'Jugador'
  if (m.rol === 'ADMIN') return 'Admin'
  return `${m.rol === 'JUEZ' ? 'Juez' : 'Tienda'}: ${m.tienda?.nombre ?? ''}`
}

/** La tarjeta de Mi cuenta: en qué modo estoy y, al tocar Cambiar, los demás. */
function Tarjeta({ modos, actual, elegir }: { modos: Modo[]; actual: number; elegir: (modo: Modo) => void }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <div className="flex flex-col gap-3.5 px-4 py-3.5 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
      <div className="flex items-center justify-between gap-4">
        <span>
          <span className="block text-[13px] leading-[18px] text-on-surface-variant">Estás usando la app como</span>
          <strong className="block font-headline-md text-[23px] leading-[1.2] font-semibold">{nombreModo(modos[actual])}</strong>
        </span>
        <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className={BOTON_SECUNDARIO}>Cambiar</button>
      </div>
      {abierta && (
        <div role="group" aria-label="Cambiar de modo" className="flex flex-wrap gap-1">
          {modos.map((m, i) => (
            <button key={`${m.rol}-${m.tienda?.id ?? ''}`} type="button" aria-pressed={i === actual} disabled={i === actual} onClick={() => elegir(m)}
              className={`flex-1 min-h-11 px-3 text-sm font-semibold whitespace-nowrap ${i === actual ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'}`}>
              {nombreModo(m)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Elegir en qué modo está la cuenta (B1): un mismo login, varios modos. Solo aparece si tiene más de uno.
 * Al cambiar, va a la primera pantalla de ese modo.
 */
export function SelectorModo() {
  const sesion = useSesion()
  const modos = useModos()
  const cambiar = useCambiarModo()
  const navegar = useNavigate()
  if (!sesion || modos.length < 2) return null
  const actual = modos.findIndex((m) => mismoModo(m, sesion))

  const elegir = (modo: Modo) => {
    cambiar(modo)
    navegar(INICIO_PANEL[modo.rol])
  }
  return <Tarjeta modos={modos} actual={actual} elegir={elegir} />
}
