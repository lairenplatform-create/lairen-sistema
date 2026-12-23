// Cómo se juega un evento (B7): el suizo y el top a 1 o al mejor de 3, y el formato.
// B8: si pide deck list y hasta cuándo se carga.

import type { DatosEvento, MejorDe } from '../../api/tipos'
import { claseCampo } from './estilos'
import { Campo } from './piezas'

const FORMATOS = ['Construido', 'Pre release', 'Sellado', 'Draft', 'Chaos draft', 'Qubo']

export type ComoSeJuega = Pick<DatosEvento, 'mejorDeSuizo' | 'mejorDeTop' | 'formato' | 'pideLista' | 'listaHasta' | 'verMazo'>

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
      <Campo etiqueta="Formato">
        <select value={valor.formato} onChange={(e) => cambiar({ ...valor, formato: e.target.value })} className={claseCampo()}>
          {FORMATOS.map((f) => <option key={f}>{f}</option>)}
        </select>
      </Campo>
      <Campo etiqueta="Deck list" ayuda="Los jugadores la pegan; la ven el juez y el rival">
        <label className="flex items-center gap-2 font-body-md text-body-md text-on-surface py-2">
          <input type="checkbox" checked={valor.pideLista} onChange={(e) => cambiar({ ...valor, pideLista: e.target.checked })} />
          Pide deck list
        </label>
      </Campo>
      {valor.pideLista && (
        <>
          <Campo etiqueta="Lista hasta" ayuda="Vacío: hasta que empieza">
            <input type="datetime-local" value={valor.listaHasta ?? ''} onChange={(e) => cambiar({ ...valor, listaHasta: e.target.value || null })}
              className={claseCampo()} />
          </Campo>
          <Campo etiqueta="Ver mazo rival" ayuda="Antes de cada ronda; solo ahí el rival ve la lista">
            <label className="flex items-center gap-2 font-body-md text-body-md text-on-surface py-2">
              <input type="checkbox" checked={valor.verMazo} onChange={(e) => cambiar({ ...valor, verMazo: e.target.checked })} />
              5 minutos
            </label>
          </Campo>
        </>
      )}
    </>
  )
}
