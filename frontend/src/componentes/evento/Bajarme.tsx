// Bajarse de un evento (o salir de su espera), con la pregunta antes de hacerlo.

import { useState } from 'react'
import { useAnotarme } from '../../api/consultas'
import type { MiInscripcion } from '../../api/tipos'
import { ErrorFormulario } from '../../paginas/cuenta/piezas'
import { BOTON_PELIGRO, BOTON_SECUNDARIO } from '../../ui/clases'

export function Bajarme({ mia, clase, className = '' }: { mia: MiInscripcion; clase: string; className?: string }) {
  const { bajar } = useAnotarme(mia.evento.id)
  const [seguro, setSeguro] = useState(false)
  const espera = mia.lugarEspera !== null
  if (!seguro) {
    return <button type="button" onClick={() => setSeguro(true)} className={`${clase} ${className}`}>{espera ? 'Salir de la espera' : 'Bajarme'}</button>
  }
  return (
    <div role="alertdialog" aria-label="Confirmar" className={`basis-full flex flex-col gap-3.5 p-4 border border-[#a12a2a] ${className}`}>
      <p className="text-[15px] leading-[22px] text-on-surface">{espera ? '¿Salís de la espera? Si volvés, quedás último.' : '¿Te bajás? Tu lugar queda libre para otro.'}</p>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={bajar.isPending} onClick={() => bajar.mutate()} className={`${BOTON_PELIGRO} !px-2`}>Sí, bajarme</button>
        <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} !px-2`}>Me quedo</button>
      </div>
      <ErrorFormulario error={bajar.error} />
    </div>
  )
}
