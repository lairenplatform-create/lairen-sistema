// B8: el jugador anotado pega su deck list tal cual (la app no la revisa) hasta el plazo del evento.
// La ven el juez y su rival, nunca el público.

import { useState } from 'react'
import { useAnotarme } from '../../api/consultas'
import type { Evento } from '../../api/tipos'
import { ErrorFormulario } from '../../paginas/cuenta/piezas'
import { momentoArgentina } from '../../ui/formato'

export function MiDeckList({ evento, deckList }: { evento: Evento; deckList: string | null }) {
  const { lista } = useAnotarme(evento.id)
  const [texto, setTexto] = useState(deckList ?? '')
  const [abiertaAlEntrar] = useState(() => evento.listaHasta === null || Date.parse(evento.listaHasta) > Date.now())
  const hasta = evento.listaHasta ? momentoArgentina(evento.listaHasta) : null
  const cerrada = evento.estado !== 'PROXIMA' || !abiertaAlEntrar

  return (
    <form aria-label="Mi deck list" className="flex flex-col gap-space-sm"
      onSubmit={(e) => { e.preventDefault(); lista.mutate(texto) }}>
      <label className="flex flex-col gap-1 font-label-sm text-label-sm text-outline">
        Mi deck list
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)} readOnly={cerrada} rows={10} maxLength={5000}
          placeholder={'Subtipos: ...\nReino: (total: 45)\n...'}
          className="bg-surface-container-lowest border border-surface-container-highest text-on-surface px-3 py-2 font-body-md text-body-md normal-case tracking-normal" />
      </label>
      <p className="font-body-sm text-body-sm text-outline">
        {cerrada ? 'Ya cerró la carga de listas: si hace falta cambiarla, hablá con el juez.'
          : `Pegala como la arma tu aplicación. ${hasta ? `Se puede cambiar hasta el ${hasta.dia} ${hasta.evento} a las ${hasta.hora} hs.` : 'Se puede cambiar hasta que empiece el evento.'} La ven el juez y tu rival.`}
      </p>
      <ErrorFormulario error={lista.error} />
      {lista.isSuccess && <p role="status" className="font-body-sm text-body-sm text-antigua-claro">Lista guardada.</p>}
      {!cerrada && (
        <button type="submit" disabled={lista.isPending || texto === (deckList ?? '')}
          className="self-start px-5 py-2.5 bg-secondary hover:bg-secondary-fixed text-on-secondary font-label-md text-label-md uppercase tracking-wider disabled:opacity-50">
          Guardar lista
        </button>
      )}
    </form>
  )
}
