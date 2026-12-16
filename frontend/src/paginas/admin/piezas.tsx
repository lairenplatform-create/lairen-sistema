// Piezas comunes del panel admin: cabecera, tarjetas, avisos de resultado, confirmación y campos.
// Estilo: DESIGN.md (inputs #0a0a0c con borde #27272a, foco dorado).

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { ApiError } from '../../api/cliente'
import { useSesion } from '../../api/useSesion'
import { Icono } from '../../ui/Icono'

export function CabeceraAdmin({ titulo, descripcion }: { titulo: string; descripcion: string }) {
  const tienda = useSesion()?.tienda
  return (
    <header className="flex flex-col gap-1 mb-space-lg">
      <span className="flex items-center gap-1.5 font-label-sm text-label-sm uppercase tracking-widest text-secondary">
        <span className="w-1.5 h-1.5 rounded-full bg-secondary" /> {tienda ? `Panel de ${tienda.nombre}` : 'Panel admin'}
      </span>
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">{titulo}</h1>
      <p className="font-body-md text-body-md text-on-surface-variant max-w-2xl">{descripcion}</p>
    </header>
  )
}

export function Tarjeta({ titulo, icono, subtitulo, children, acciones }: {
  titulo: string
  icono: string
  subtitulo?: string
  children: ReactNode
  acciones?: ReactNode
}) {
  return (
    <section aria-label={titulo} className="bg-surface-container-low flex flex-col">
      <div className="flex flex-wrap items-start justify-between gap-space-sm p-space-md border-b border-surface-container">
        <div className="flex items-start gap-space-sm">
          <Icono nombre={icono} className="text-primary-container mt-0.5" />
          <div>
            <h2 className="font-headline-sm text-headline-sm text-on-surface">{titulo}</h2>
            {subtitulo && <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">{subtitulo}</span>}
          </div>
        </div>
        {acciones}
      </div>
      <div className="p-space-md flex flex-col gap-space-md">{children}</div>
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
        className="w-full max-w-md bg-[#181820] border border-[#3f3f46] shadow-[0_8px_24px_rgba(0,0,0,0.6)] p-space-lg flex flex-col gap-space-md">
        <h2 className="flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface">
          <Icono nombre={peligro ? 'warning' : 'help'} className={peligro ? 'text-error' : 'text-secondary'} />
          {titulo}
        </h2>
        <div className="font-body-md text-body-md text-on-surface-variant flex flex-col gap-2">{children}</div>
        <div className="flex justify-end gap-space-sm">
          <button type="button" onClick={cancelar}
            className="px-4 py-2 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
            Cancelar
          </button>
          <button ref={boton} type="button" onClick={confirmar} disabled={ocupado}
            className={`px-4 py-2 font-label-md text-label-md uppercase tracking-wider transition-colors disabled:opacity-50 ${
              peligro ? 'bg-error-container text-on-error-container hover:bg-[#b3000d]' : 'bg-primary-container text-on-primary hover:bg-inverse-primary'
            }`}>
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
      <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">{etiqueta}</span>
      {children}
      {ayuda && <span className="font-body-sm text-body-sm text-outline">{ayuda}</span>}
    </label>
  )
}


/** Botón principal del panel (dorado, como "Validar y cargar evento" de Stitch). */
export function BotonPrincipal({ children, ocupado, icono, ...props }: {
  children: ReactNode
  ocupado?: boolean
  icono: string
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button {...props} disabled={props.disabled || ocupado}
      className="self-start flex items-center gap-2 px-5 py-2.5 bg-secondary hover:bg-secondary-container text-on-secondary font-label-md text-label-md uppercase tracking-wider transition-colors disabled:opacity-50 disabled:pointer-events-none">
      <Icono nombre={ocupado ? 'progress_activity' : icono} className={`text-[18px] ${ocupado ? 'animate-spin' : ''}`} />
      {children}
    </button>
  )
}
