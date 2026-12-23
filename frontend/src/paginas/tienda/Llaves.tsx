// El corte en juego: el tiempo y las llaves. Se toca al que ganó; solo se puede cambiar la ronda que se juega.

import { usePublicarLlaves, useResultadoJuez, useTerminarEvento } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { esDelTop, paraGanar } from '../../torneo/evento'
import { nombreLlave } from '../../torneo/top'
import { BOTON_PRINCIPAL } from '../../ui/clases'
import { Cuadro } from './Cuadro'
import { Falla } from './piezas'
import { Tiempo } from './Tiempo'

export function Llaves({ datos }: { datos: Rondas }) {
  const { evento, siguiente } = datos
  const resultado = useResultadoJuez(evento.id)
  const seguir = usePublicarLlaves(evento.id)
  const terminar = useTerminarEvento(evento.id)
  const actual = datos.rondas.filter(esDelTop).at(-1)!
  const jugadas = actual.mesas.filter((m) => m.b)
  const final = actual.mesas.length === 1
  const campeon = final ? [actual.mesas[0].a, actual.mesas[0].b].find((j) => j?.id === actual.mesas[0].ganadorId) : undefined
  const gana = paraGanar(evento, actual.ronda)

  return (
    <>
      <Tiempo datos={datos} corte titulo={nombreLlave(actual.mesas.length)[0]} van={jugadas.filter((m) => !m.enJuego).length} total={jugadas.length}>
        <strong className="text-[15px] font-semibold">{final ? `Ganó ${campeon?.nombre}.` : 'Ya están todos los resultados.'}</strong>
        {siguiente === 'TERMINAR'
          ? <button type="button" disabled={terminar.isPending} onClick={() => terminar.mutate(false)} className={BOTON_PRINCIPAL}>Terminar el evento</button>
          : <button type="button" disabled={seguir.isPending} onClick={() => seguir.mutate(!!datos.borrador)} className={BOTON_PRINCIPAL}>Pasar a {nombreLlave(actual.mesas.length / 2)[2]}</button>}
        <Falla error={seguir.error ?? terminar.error} />
      </Tiempo>
      <p className="text-[15px] leading-[22px] text-on-surface-variant">Tocá al que ganó. Si te equivocaste, tocá al otro. Si empatan, vuelven a jugar de cero.</p>
      <Falla error={resultado.error} />
      <Cuadro key={actual.ronda} datos={datos} ocupado={resultado.isPending}
        tocar={datos.borrador ? undefined : (m, gano) => resultado.mutate({ partidoId: m.partidoId!, games: gano === m.a.id ? [gana, 0] : [0, gana] })} />
    </>
  )
}
