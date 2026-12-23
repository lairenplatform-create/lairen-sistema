import type { ReactNode } from 'react'
import { LISTA_ROLES, ROLES } from '../../api/permisos'
import type { RolTienda } from '../../api/tipos'
import { Campo, Selector } from './campos'

/** "Qué puede hacer", con la explicación del rol abajo. */
export function ElegirRol({ valor, cambiar, disabled, children }: { valor: RolTienda; cambiar: (r: RolTienda) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Campo etiqueta="Qué puede hacer">
        {(id) => (
          <Selector id={id} valor={valor} disabled={disabled} cambiar={(r) => cambiar(r as RolTienda)}>
            {LISTA_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].nombre}</option>)}
          </Selector>
        )}
      </Campo>
      <span className="text-sm leading-5 text-on-surface-variant">{children}</span>
    </div>
  )
}
