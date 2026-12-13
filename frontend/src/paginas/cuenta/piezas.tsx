// Piezas de las pantallas de la cuenta del jugador (entrar, registrarse, confirmar, recuperar la clave).

import { useId, useState, type ReactNode } from 'react'
import { ApiError } from '../../api/cliente'
import { Icono } from '../../ui/Icono'
import { claseCampo } from '../admin/estilos'

/** Tarjeta centrada con el título de la pantalla. */
export function PantallaCuenta({ titulo, bajada, children }: { titulo: string; bajada?: ReactNode; children: ReactNode }) {
  return (
    <div className="contenedor py-space-xl flex justify-center">
      <section aria-label={titulo} className="w-full max-w-md bg-surface-container-low border border-[#27272a] p-space-lg flex flex-col gap-space-md">
        <header className="flex flex-col gap-1">
          <h1 className="font-headline-sm text-headline-sm text-primary">{titulo}</h1>
          {bajada && <p className="font-body-md text-body-md text-on-surface-variant">{bajada}</p>}
        </header>
        {children}
      </section>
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
      <label htmlFor={id} className="font-label-sm text-label-sm uppercase tracking-widest text-outline">{etiqueta}</label>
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
      <label htmlFor={id} className="font-label-sm text-label-sm uppercase tracking-widest text-outline">{etiqueta}</label>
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
export function BotonCuenta({ children, ocupado, icono, disabled, onClick, type = 'submit' }: {
  children: ReactNode
  ocupado?: boolean
  icono: string
  disabled?: boolean
  onClick?: () => void
  type?: 'submit' | 'button'
}) {
  return (
    <button type={type} onClick={onClick} disabled={disabled || ocupado}
      className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-secondary hover:bg-secondary-container text-on-secondary font-label-md text-label-md uppercase tracking-wider transition-colors disabled:opacity-50 disabled:pointer-events-none">
      <Icono nombre={ocupado ? 'progress_activity' : icono} className={`text-[18px] ${ocupado ? 'animate-spin' : ''}`} />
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
    <p role="alert" className="flex items-start gap-2 border-l-[3px] border-error bg-surface-container-lowest px-space-sm py-2 font-body-md text-body-md text-on-surface">
      <Icono nombre="error" className="text-error text-[20px]" /> {texto}
    </p>
  )
}

/** Aviso de que algo salió bien (mail mandado, contraseña cambiada). */
export function AvisoOk({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="flex items-start gap-2 border-l-[3px] border-antigua bg-surface-container-lowest px-space-sm py-2 font-body-md text-body-md text-on-surface">
      <Icono nombre="mark_email_read" className="text-antigua-claro text-[20px]" /> <span>{children}</span>
    </p>
  )
}
