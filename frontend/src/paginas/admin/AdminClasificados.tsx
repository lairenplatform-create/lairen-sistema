// Admin → Clasificados: las listas para bajar en Excel y, al final, cerrar la temporada.

import { useState } from 'react'
import { useCerrarTemporada, useTemporadas } from '../../api/consultas'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { ListasDeClasificados } from '../Clasificados'
import { Falla } from '../tienda/piezas'

export function AdminClasificados() {
  return <ListasDeClasificados><CerrarTemporada /></ListasDeClasificados>
}

/** B23: la temporada abierta suma los pases; al cerrarla se abre la siguiente. */
function CerrarTemporada() {
  const abierta = useTemporadas().data?.find((t) => t.abierta)
  const cerrar = useCerrarTemporada()
  const [seguro, setSeguro] = useState(false)
  if (!abierta) return null
  const { anio } = abierta
  if (!seguro) return <button type="button" onClick={() => setSeguro(true)} className={`${BOTON_SECUNDARIO} md:self-start`}>Cerrar la temporada {anio}</button>
  return (
    <div role="alertdialog" aria-label={`¿Cerrás la temporada ${anio}?`} className="flex flex-col gap-3.5 p-4 bg-surface-container-low">
      <p className="text-[15px] leading-[22px]">¿Cerrás la temporada {anio}? Lo que se juegue desde ahora da pases para el Nacional {anio + 1}. No se puede deshacer.</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={cerrar.isPending} onClick={() => cerrar.mutate(undefined, { onSuccess: () => setSeguro(false) })} className={`${BOTON_PRINCIPAL} flex-[1_1_120px]`}>Sí, cerrarla</button>
        <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} flex-[1_1_80px]`}>No</button>
      </div>
      <Falla error={cerrar.error} />
    </div>
  )
}
