// Piezas comunes del panel admin: cabecera, tarjetas, avisos de resultado, confirmación y campos.

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ApiError } from '../../api/cliente'
import { BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Icono } from '../../ui/Icono'

export function CabeceraAdmin({ titulo, descripcion, antes, acciones }: {
  titulo: string
  descripcion?: string
  /** Arriba del título, en dorado: el día y la hora de un evento. */
  antes?: string
  acciones?: ReactNode
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-space-md">
      <div className="flex flex-col gap-1 min-w-0">
        {antes && <span className="text-[15px] font-semibold text-primary-fixed">{antes}</span>}
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">{titulo}</h1>
        {descripcion && <p className="text-[15px] text-on-surface-variant max-w-2xl">{descripcion}</p>}
      </div>
      {acciones}
    </header>
  )
}

export function Tarjeta({ titulo, subtitulo, children, acciones }: {
  titulo: string
  subtitulo?: string
  children: ReactNode
  acciones?: ReactNode
}) {
  return (
    <section aria-label={titulo} className="min-w-0 bg-surface-container-low flex flex-col gap-space-md p-4 md:p-5">
      <div className="flex flex-wrap items-start justify-between gap-space-sm">
        <div className="min-w-0">
          <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">{titulo}</h2>
          {subtitulo && <p className="font-body-sm text-body-sm text-on-surface-variant">{subtitulo}</p>}
        </div>
        {acciones}
      </div>
      {children}
    </section>
  )
}

export type Resultado = { tipo: 'ok'; texto: ReactNode } | { tipo: 'error'; error: unknown } | null

/** Aviso del resultado de una acción: verde si salió bien, rojo con el detalle del back si no. */
export function AvisoResultado({ resultado, cerrar }: { resultado: Resultado; cerrar: () => void }) {
  if (!resultado) return null
  const ok = resultado.tipo === 'ok'
  const e = !ok && resultado.error instanceof ApiError ? resultado.error : null
  const campos = e ? Object.entries(e.errores) : []

  return (
    <div role={ok ? 'status' : 'alert'}
      className={`flex items-start gap-space-sm px-space-md py-space-sm border-l-[3px] bg-surface-container-lowest ${ok ? 'border-antigua' : 'border-error'}`}>
      <Icono nombre={ok ? 'check_circle' : 'error'} className={ok ? 'text-antigua-claro' : 'text-error'} />
      <div className="flex-1 flex flex-col gap-0.5 font-body-md text-body-md">
        {ok ? (
          <span className="text-on-surface">{resultado.texto}</span>
        ) : (
          <>
            <span className="text-on-surface font-semibold">{e ? (e.sinConexion ? 'Sin conexión con el servidor' : e.titulo) : 'No se pudo hacer'}</span>
            <span className="text-on-surface-variant">{e?.message ?? 'Ocurrió un error inesperado.'}</span>
            {campos.map(([campo, mensaje]) => (
              <span key={campo} className="text-on-surface-variant font-body-sm text-body-sm">· {campo}: {mensaje}</span>
            ))}
          </>
        )}
      </div>
      <button type="button" onClick={cerrar} aria-label="Cerrar aviso" className="text-outline hover:text-on-surface">
        <Icono nombre="close" className="text-[18px]" />
      </button>
    </div>
  )
}

/** Diálogo para confirmar una acción que no se puede deshacer (borrar) o que cambia las tablas. */
export function Confirmar({ titulo, children, textoConfirmar, peligro = false, ocupado = false, confirmar, cancelar }: {
  titulo: string
  children: ReactNode
  textoConfirmar: string
  peligro?: boolean
  ocupado?: boolean
  confirmar: () => void
  cancelar: () => void
}) {
  const boton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    boton.current?.focus()
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cancelar()
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [cancelar])

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-margin" onMouseDown={cancelar}>
      <div role="alertdialog" aria-modal="true" aria-label={titulo} onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-surface-container-low border border-surface-container-highest shadow-[0_8px_24px_rgba(0,0,0,0.6)] p-space-lg flex flex-col gap-space-md">
        <h2 className="flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface">
          <Icono nombre={peligro ? 'warning' : 'help'} className={peligro ? 'text-error' : 'text-secondary'} />
          {titulo}
        </h2>
        <div className="font-body-md text-body-md text-on-surface-variant flex flex-col gap-2">{children}</div>
        <div className="flex justify-end gap-space-sm">
          <button type="button" onClick={cancelar}
            className={BOTON_SECUNDARIO}>
            Cancelar
          </button>
          <button ref={boton} type="button" onClick={confirmar} disabled={ocupado}
            className={peligro ? BOTON_PELIGRO : BOTON_PRINCIPAL}>
            {ocupado ? 'Un momento…' : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  )
}

export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: string }) {
  return (
    <label className="flex flex-col gap-1.5 min-w-0">
      <span className="text-sm font-semibold text-on-surface">{etiqueta}</span>
      {children}
      {ayuda && <span className="font-body-sm text-body-sm text-outline">{ayuda}</span>}
    </label>
  )
}

/** Botón principal del panel. */
export function BotonPrincipal({ children, ocupado, ...props }: { children: ReactNode; ocupado?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} disabled={props.disabled || ocupado} className={`${BOTON_PRINCIPAL} self-start`}>
      {ocupado && <Icono nombre="progress_activity" className="text-[18px] animate-spin" />}
      {children}
    </button>
  )
}
