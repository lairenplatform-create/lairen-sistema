// Selector de top cut de un evento: sin top, top 4, 8, 16 o 32.

import { claseCampo } from './estilos'
import { Campo } from './piezas'

export function CampoTopCut({ valor, cambiar }: { valor: number | null; cambiar: (v: number | null) => void }) {
  return (
    <Campo etiqueta="Top cut" ayuda="Si quedan menos jugadores, se achica solo">
      <select value={valor ?? ''} onChange={(e) => cambiar(e.target.value ? Number(e.target.value) : null)} className={claseCampo()}>
        <option value="">Sin top</option>
        {[4, 8, 16, 32].map((n) => <option key={n} value={n}>Top {n}</option>)}
      </select>
    </Campo>
  )
}
