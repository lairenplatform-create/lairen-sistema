// Piezas de las pantallas de la cuenta del jugador (entrar, registrarse, confirmar, recuperar la clave).

import { onlineManager } from '@tanstack/react-query'
import { useId, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/cliente'
import { BOTON_PRINCIPAL } from '../../ui/clases'
import { Icono } from '../../ui/Icono'
import { DEPARTAMENTOS_URUGUAY, PROVINCIAS_ARGENTINA } from '../../ui/tiendas'
import { claseCampo } from '../admin/estilos'

/** Una pantalla de la cuenta. Con `portada` (entrar, registrarse), en la compu va el logo grande a la izquierda. */
export function PantallaCuenta({ titulo, bajada, portada = false, children }: { titulo: string; bajada?: ReactNode; portada?: boolean; children: ReactNode }) {
  const contenido = (
    <section aria-label={titulo} className="w-full max-w-[420px] flex flex-col gap-5.5">
      <header className="flex flex-col gap-1.5">
        <h1 className="font-headline-lg text-[34px] lg:text-[40px] leading-[1.1] font-semibold text-on-surface">{titulo}</h1>
        {bajada && <p className="text-[15px] text-on-surface-variant">{bajada}</p>}
      </header>
      {children}
    </section>
  )
  if (!portada) return <div className="contenedor pt-5 pb-8 md:py-space-xl flex justify-center">{contenido}</div>
  return (
    <div className="min-h-dvh flex flex-col lg:grid lg:grid-cols-2">
      <header className="relative flex flex-col lg:bg-[radial-gradient(60%_60%_at_50%_50%,#33270f,#0e0e13)]">
        <div className="h-16 lg:h-auto flex items-center px-4 lg:p-10 max-lg:bg-surface-container-lowest">
          <Link to="/" className="inline-flex items-center min-h-11 text-sm text-primary underline hover:text-primary-fixed">Volver al inicio</Link>
        </div>
        <img src="/lairen.webp" alt="Lairen La Historia" className="mx-auto pt-4 lg:pt-0 lg:my-auto w-32 lg:w-full lg:max-w-md" />
      </header>
      <main className="flex-1 px-4 pt-4 pb-10 lg:p-12 flex justify-center lg:items-center">{contenido}</main>
    </div>
  )
}

/** Los términos se aceptan al crear la cuenta. Los links abren aparte para no perder lo escrito. */
export function Acepto({ valor, cambiar, intento }: { valor: boolean; cambiar: (v: boolean) => void; intento: boolean }) {
  const id = useId()
  const falta = intento && !valor
  const link = 'text-primary underline hover:text-primary-fixed'
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-start gap-3 text-[15px]">
        <input id={id} type="checkbox" checked={valor} onChange={(e) => cambiar(e.target.checked)} aria-invalid={falta || undefined}
          aria-describedby={falta ? `${id}-error` : undefined} className="flex-none w-5.5 h-5.5 accent-primary" />
        <label htmlFor={id}>
          Leí y acepto los <a href="/terminos" target="_blank" className={link}>Términos y condiciones</a> y la <a href="/privacidad" target="_blank" className={link}>Política de privacidad</a>.
        </label>
      </div>
      {falta && <span id={`${id}-error`} className="font-body-sm text-body-sm text-error">Para crear la cuenta tenés que aceptarlos.</span>}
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
          aria-describedby={error || ayuda ? `${id}-ayuda` : undefined} className={claseCampo(`pr-22 ${error ? 'border-error' : ''}`)} />
        <button type="button" onClick={() => setVer((v) => !v)} aria-label={ver ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          className="absolute right-0 top-0 h-full px-3.5 text-sm font-semibold text-primary hover:text-primary-fixed">
          {ver ? 'Ocultar' : 'Mostrar'}
        </button>
      </div>
      {(error || ayuda) && (
        <span id={`${id}-ayuda`} className={`font-body-sm text-body-sm ${error ? 'text-error' : 'text-outline'}`}>{error ?? ayuda}</span>
      )}
    </div>
  )
}

export function CampoLista({ etiqueta, valor, cambiar, ayuda, children }: { etiqueta: string; valor: string; cambiar: (v: string) => void; ayuda?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-on-surface">{etiqueta}</span>
      <select value={valor} onChange={(e) => cambiar(e.target.value)} className={claseCampo()}>{children}</select>
      {ayuda && <span className="font-body-sm text-body-sm text-outline">{ayuda}</span>}
    </label>
  )
}

/** Las provincias de Argentina y los departamentos de Uruguay; `valor` por si quedó uno de una lista anterior. */
export function DondeJugas({ valor, cambiar, ayuda }: { valor: string; cambiar: (v: string) => void; ayuda?: string }) {
  const conocido = !valor || PROVINCIAS_ARGENTINA.includes(valor) || DEPARTAMENTOS_URUGUAY.includes(valor)
  return (
    <CampoLista etiqueta="Dónde jugás" valor={valor} cambiar={cambiar} ayuda={ayuda}>
      <option value="">Elegí tu provincia o departamento</option>
      {!conocido && <option>{valor}</option>}
      <optgroup label="Argentina">{PROVINCIAS_ARGENTINA.map((p) => <option key={p}>{p}</option>)}</optgroup>
      <optgroup label="Uruguay">{DEPARTAMENTOS_URUGUAY.map((p) => <option key={p}>{p}</option>)}</optgroup>
    </CampoLista>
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

/** Lo que se toca sin internet queda en espera en la página: si la cierra, se pierde. */
export function SinInternet() {
  const conectado = useSyncExternalStore((f) => onlineManager.subscribe(f), () => onlineManager.isOnline())
  return (
    <div role="status" className="contents">
      {!conectado && (
        <p className="flex items-start gap-2 border border-primary/60 px-4 py-3 text-[15px] text-on-surface">
          <Icono nombre="wifi_off" className="text-primary text-[20px]" /> Sin internet. Lo que cargues se manda solo cuando vuelva: no cierres esta página.
        </p>
      )}
    </div>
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
