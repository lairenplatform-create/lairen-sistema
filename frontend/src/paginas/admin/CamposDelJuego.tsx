// Cómo se juega un evento (B7): el suizo y el top a 1 o al mejor de 3, y el formato en texto libre.

import type { DatosEvento, MejorDe } from '../../api/tipos'
import { claseCampo } from './estilos'
import { Campo } from './piezas'

export type ComoSeJuega = Pick<DatosEvento, 'mejorDeSuizo' | 'mejorDeTop' | 'formato'>

export function CamposDelJuego({ valor, cambiar, conTop }: { valor: ComoSeJuega; cambiar: (v: ComoSeJuega) => void; conTop: boolean }) {
  const partidas = (etiqueta: string, campo: 'mejorDeSuizo' | 'mejorDeTop') => (
    <Campo etiqueta={etiqueta}>
      <select value={valor[campo]} onChange={(e) => cambiar({ ...valor, [campo]: Number(e.target.value) as MejorDe })} className={claseCampo()}>
        <option value={1}>A 1</option>
        <option value={3}>Al mejor de 3</option>
      </select>
    </Campo>
  )
  return (
    <>
      {partidas('Partidas del suizo', 'mejorDeSuizo')}
      {conTop && partidas('Partidas del top', 'mejorDeTop')}
      <Campo etiqueta="Formato" ayuda="Opcional, por ejemplo Constructed">
        <input type="text" maxLength={40} value={valor.formato} onChange={(e) => cambiar({ ...valor, formato: e.target.value })} className={claseCampo()} />
      </Campo>
    </>
  )
}
