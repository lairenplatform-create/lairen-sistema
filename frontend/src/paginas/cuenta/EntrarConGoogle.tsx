// "o" + botón de Google, para entrar o para crear la cuenta. Si ya tenía cuenta, entra; si es la
// primera vez, va a /registro/google a elegir nombre y usuario.

import { useNavigate } from 'react-router'
import { useEntrarConGoogle } from '../../api/consultas'
import { destinoAlEntrar } from '../../layout/panel'
import { leerSesion } from '../../api/sesion'
import { Icono } from '../../ui/Icono'
import { BotonGoogle } from './BotonGoogle'
import { clientIdGoogle } from './google'
import { ErrorFormulario } from './piezas'

/** Con `antes`, el botón va arriba del formulario y la "o" abajo. */
export function EntrarConGoogle({ volverA, texto, antes = false }: { volverA?: string; texto?: 'continue_with' | 'signup_with'; antes?: boolean }) {
  const navegar = useNavigate()
  const google = useEntrarConGoogle()
  if (!clientIdGoogle()) return null

  const alEntrar = (credencial: string) => google.mutate(credencial, {
    onSuccess: (r) => {
      if (r.sesion) {
        navegar(destinoAlEntrar(leerSesion()?.rol ?? 'JUGADOR', volverA), { replace: true })
      } else if (r.registro) {
        navegar('/registro/google', { state: { registro: r.registro, volverA } })
      }
    },
  })

  return (
    <div className="flex flex-col gap-4">
      <div className={`${antes ? 'order-last' : ''} flex items-center gap-space-sm text-outline font-label-sm text-label-sm`} aria-hidden="true">
        <span className="flex-1 h-px bg-surface-container-highest" /> o <span className="flex-1 h-px bg-surface-container-highest" />
      </div>
      <BotonGoogle alEntrar={alEntrar} texto={texto} />
      {google.isPending && (
        <span role="status" className="flex items-center justify-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
          <Icono nombre="progress_activity" className="animate-spin text-[18px]" /> Entrando con Google…
        </span>
      )}
      <ErrorFormulario error={google.error} />
    </div>
  )
}
