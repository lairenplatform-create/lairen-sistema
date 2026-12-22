// B15: el admin asigna jueces a un evento (solo a quien ya es juez de alguna tienda). Les llega un mail y aceptan
// desde su cuenta; con alguno aceptado, los jueces de la tienda dejan de llevar ese evento.

import { useState } from 'react'
import { useCambioJueces, useJuecesDelEvento } from '../../api/consultas'
import { ErrorFormulario } from '../cuenta/piezas'
import { BOTON_SECUNDARIO } from '../../ui/clases'
import { botonChico, claseCampo } from './estilos'
import { Tarjeta } from './piezas'

export function JuecesDelEvento({ id, titulo, cerrar }: { id: number; titulo: string; cerrar: () => void }) {
  const jueces = useJuecesDelEvento(id).data ?? []
  const cambiar = useCambioJueces(id)
  const [usuario, setUsuario] = useState('')

  const asignar = (e: React.FormEvent) => {
    e.preventDefault()
    cambiar.mutate({ usuario }, { onSuccess: () => setUsuario('') })
  }

  return (
    <Tarjeta titulo={`Jueces de ${titulo}`}
      subtitulo="Con alguno aceptado, los jueces de la tienda no llevan este evento (el dueño y los organizadores sí)."
      acciones={<button type="button" className={botonChico} onClick={cerrar}>Cerrar</button>}>
      {cambiar.error && <ErrorFormulario error={cambiar.error} />}
      {jueces.length > 0 && (
        <ul aria-label="Jueces asignados" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest text-[15px]">
          {jueces.map((j) => (
            <li key={j.id} className="flex items-center justify-between gap-space-sm py-1.5">
              <span className="text-on-surface">{j.juez}
                <span className="text-outline font-body-sm text-body-sm"> · {j.aceptado ? 'aceptó' : 'falta que acepte'}</span></span>
              <button type="button" className={botonChico} disabled={cambiar.isPending} aria-label={`Sacar a ${j.juez}`}
                onClick={() => cambiar.mutate({ quitar: j.id })}>Sacar</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={asignar} className="flex gap-space-sm items-end">
        <label className="flex flex-col gap-1.5 grow text-sm font-semibold text-on-surface">
          Usuario o mail del juez
          <input className={claseCampo()} value={usuario} onChange={(e) => setUsuario(e.target.value)} required maxLength={120} />
        </label>
        <button type="submit" className={BOTON_SECUNDARIO} disabled={cambiar.isPending || !usuario.trim()}>Asignar</button>
      </form>
    </Tarjeta>
  )
}
