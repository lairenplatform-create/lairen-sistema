// Piezas de las pantallas de la cuenta del jugador (entrar, registrarse, confirmar, recuperar la clave).

import { useId, useState, type ReactNode } from 'react'
import { ApiError } from '../../api/cliente'
import { BOTON_PRINCIPAL } from '../../ui/clases'
import { Icono } from '../../ui/Icono'
import { claseCampo } from '../admin/estilos'

/** Una pantalla de la cuenta. Con `portada` (entrar, registrarse), en la compu va el logo grande a la izquierda. */
export function PantallaCuenta({ titulo, bajada, portada = false, children }: { titulo: string; bajada?: ReactNode; portada?: boolean; children: ReactNode }) {
  return (
    <div className={portada ? 'grid lg:grid-cols-2 lg:min-h-[calc(100dvh-5rem)]' : ''}>
      {portada && (
        <div className="hidden lg:grid place-items-center p-12 bg-[radial-gradient(60%_60%_at_50%_50%,#33270f,#0e0e13)]">
          <img src="/lairen.webp" alt="" className="w-full max-w-md" />
        </div>
      )}
      <div className="contenedor pt-5 pb-8 md:py-space-xl flex justify-center lg:items-center">
        <section aria-label={titulo} className="w-full max-w-[460px] flex flex-col gap-5">
          <header className="flex flex-col gap-1.5">
            <h1 className="font-headline-lg text-[40px] leading-[1.1] font-semibold text-on-surface">{titulo}</h1>
            {bajada && <p className="text-[15px] text-on-surface-variant">{bajada}</p>}
          </header>
          {children}
        </section>
      </div>
    </div>
  )
}

export function CampoTexto({ etiqueta, valor, cambiar, tipo = 'text', autoComplete, ayuda, error, ...resto }: {
  etiqueta: string
  valor: string
  cambiar: (v: string) => void
  tipo?: string
  autoComplete?: string
  ayuda?: string
  error?: string
  required?: boolean
  maxLength?: number
  autoFocus?: boolean
}) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-on-surface">{etiqueta}</label>
      <input id={id} type={tipo} value={valor} onChange={(e) => cambiar(e.target.value)} autoComplete={autoComplete}
        aria-invalid={error ? true : undefined} aria-describedby={error || ayuda ? `${id}-ayuda` : undefined}
        className={claseCampo(error ? 'border-error' : '')} {...resto} />
      {(error || ayuda) && (
        <span id={`${id}-ayuda`} className={`font-body-sm text-body-sm ${error ? 'text-error' : 'text-outline'}`}>{error ?? ayuda}</span>
      )}
    </div>
  )
}

/** Contraseña con botón para verla (en vez de pedirla dos veces). */
export function CampoClave({ etiqueta = 'Contraseña', valor, cambiar, autoComplete, ayuda, error }: {
  etiqueta?: string
  valor: string
  cambiar: (v: string) => void
  autoComplete: 'current-password' | 'new-password'
  ayuda?: string
  error?: string
}) {
  const id = useId()
  const [ver, setVer] = useState(false)
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold text-on-surface">{etiqueta}</label>
      <div className="relative">
        <input id={id} type={ver ? 'text' : 'password'} value={valor} onChange={(e) => cambiar(e.target.value)} required maxLength={72}
          autoComplete={autoComplete} aria-invalid={error ? true : undefined}
          aria-describedby={error || ayuda ? `${id}-ayuda` : undefined} className={claseCampo(`pr-11 ${error ? 'border-error' : ''}`)} />
        <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar contraseña' : 'Ver contraseña'}
          aria-pressed={ver} className="absolute right-0 top-0 h-full w-11 flex items-center justify-center text-outline hover:text-on-surface">
          <Icono nombre={ver ? 'visibility_off' : 'visibility'} className="text-[20px]" />
        </button>
      </div>
      {(error || ayuda) && (
        <span id={`${id}-ayuda`} className={`font-body-sm text-body-sm ${error ? 'text-error' : 'text-outline'}`}>{error ?? ayuda}</span>
      )}
    </div>
  )
}

/** Botón ancho de los formularios de la cuenta. */
export function BotonCuenta({ children, ocupado, disabled, onClick, type = 'submit' }: {
  children: ReactNode
  ocupado?: boolean
  disabled?: boolean
  onClick?: () => void
  type?: 'submit' | 'button'
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled || ocupado}
      className={`${BOTON_PRINCIPAL} w-full gap-2`}>
      {ocupado && <Icono nombre="progress_activity" className="text-[18px] animate-spin" />}
      {children}
    </button>
  )
}

/** Error general de un formulario (los de cada campo van debajo de su campo). */
export function ErrorFormulario({ error }: { error: unknown }) {
  if (!error) return null
  const e = error instanceof ApiError ? error : null
  const texto = !e ? 'No se pudo hacer. Probá de nuevo.'
    : e.sinConexion ? 'No se pudo conectar con el servidor. Probá de nuevo en un momento.'
    : e.status === 429 ? `${e.message} (esperá ${e.reintentarEn ?? 60} segundos)`
    : Object.keys(e.errores).length ? 'Revisá los datos marcados.'
    : e.message
  return (
    <p role="alert" className="flex items-start gap-2 border border-error-container px-4 py-3 text-[15px] text-on-surface">
      <Icono nombre="error" className="text-error text-[20px]" /> {texto}
    </p>
  )
}

/** Aviso de que algo salió bien (mail mandado, contraseña cambiada). */
export function AvisoOk({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="px-4 py-3.5 bg-dorado-oscuro text-[15px] font-semibold text-primary-fixed">
      {children}
    </p>
  )
}
