// Las mesas armadas de una ronda, antes de publicarlas: tocando a dos se cambian de lugar.

import { useState } from 'react'
import { useCancelarMesas, useIntercambiar, usePublicarRonda } from '../../api/consultas'
import type { JugadorRef, Rondas } from '../../api/tipos'
import { esDelTop } from '../../torneo/evento'
import { AVISO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, SUBTITULO } from '../../ui/clases'
import { CuantasRondas } from './CuantasRondas'
import { Falla } from './piezas'

export function Mesas({ datos }: { datos: Rondas }) {
  const { id } = datos.evento
  const borrador = datos.borrador!
  const [elegido, setElegido] = useState<number | null>(null)
  const cambiar = useIntercambiar(id)
  const publicar = usePublicarRonda(id)
  const cancelar = useCancelarMesas(id)
  const ocupado = cambiar.isPending || publicar.isPending || cancelar.isPending

  const tocar = (jugadorId: number) => {
    if (elegido === null || elegido === jugadorId) return setElegido(elegido === null ? jugadorId : null)
    cambiar.mutate({ a: elegido, b: jugadorId })
    setElegido(null)
  }
  const lado = (j: JugadorRef | null) => j ? (
    <button type="button" aria-pressed={j.id === elegido} disabled={ocupado} onClick={() => tocar(j.id)}
      className={`flex-1 min-w-0 min-h-12 px-3 text-left text-[15px] font-semibold truncate ${j.id === elegido ? 'bg-primary text-on-primary' : 'hover:bg-surface-container-high'}`}>
      {j.nombre}
    </button>
  ) : <span className="flex-1 min-h-12 px-3 flex items-center text-[15px] text-outline">Libre</span>

  return (
    <section aria-label="Mesas armadas" className="max-w-[820px] flex flex-col gap-3.5">
      <h2 className={SUBTITULO}>{esDelTop(borrador) ? borrador.etiqueta : `Mesas de la ronda ${borrador.etiqueta}`}</h2>
      <p className="text-[15px] leading-[22px] text-on-surface-variant">Todavía no las ve nadie. Para cambiar a dos de lugar, tocá a uno y después al otro.</p>
      <CuantasRondas datos={datos} />
      {borrador.repetidas.length > 0 && <p role="status" className={AVISO}>Ya jugaron entre ellos: {borrador.repetidas.join(', ')}.</p>}
      <ul aria-label="Mesas del borrador" className="flex flex-col gap-1">
        {borrador.mesas.map((m) => (
          <li key={m.a.id} className="flex items-center bg-surface-container-low">
            <span className="flex-none w-11 text-center font-headline-sm text-[22px] text-outline lining-nums">{m.mesa}</span>
            {lado(m.a)}{lado(m.b)}
          </li>
        ))}
      </ul>
      <div className="flex flex-col md:flex-row gap-2">
        <button type="button" disabled={ocupado} onClick={() => publicar.mutate(undefined)} className={BOTON_PRINCIPAL}>Publicar las mesas</button>
        <button type="button" disabled={ocupado} onClick={() => cancelar.mutate(!datos.rondas.length)} className={BOTON_SECUNDARIO}>Cancelar</button>
      </div>
      <Falla error={cambiar.error ?? publicar.error ?? cancelar.error} />
    </section>
  )
}
