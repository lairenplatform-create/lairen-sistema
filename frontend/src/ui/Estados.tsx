// Estados comunes de una consulta: cargando, error y vacío. Cada pantalla los usa igual.

import { useEffect, useState, type ReactNode } from 'react'
import { ApiError } from '../api/cliente'
import { Icono } from './Icono'

/** Pasado este tiempo cargando, avisamos que el back puede estar despertando (Render free). */
const AVISO_DESPERTAR_MS = 4_000

export function Cargando({ texto = 'Cargando…' }: { texto?: string }) {
  const [lento, setLento] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setLento(true), AVISO_DESPERTAR_MS)
    return () => clearTimeout(t)
  }, [])

  return (
    <div role="status" aria-live="polite" className="flex flex-col items-center justify-center gap-space-sm py-space-xl text-on-surface-variant">
      <Icono nombre="local_fire_department" relleno className="text-primary-container text-[28px] animate-pulse" />
      <span className="font-label-md text-label-md uppercase">{texto}</span>
      {lento && (
        <span className="font-body-sm text-body-sm text-outline text-center max-w-xs">
          El servidor se está despertando. La primera carga puede tardar hasta un minuto.
        </span>
      )}
    </div>
  )
}

export function MensajeError({ error, reintentar }: { error: unknown; reintentar?: () => void }) {
  const e = error instanceof ApiError ? error : null
  const titulo = e?.sinConexion ? 'Sin conexión con el servidor' : (e?.titulo ?? 'Algo salió mal')
  const detalle = e?.message ?? 'Ocurrió un error inesperado.'

  return (
    <div role="alert" className="flex gap-space-md bg-surface-container-low border-l-[3px] border-error p-space-md">
      <Icono nombre="error" className="text-error" />
      <div className="flex flex-col gap-space-xs">
        <span className="font-title-md text-title-md text-on-surface">{titulo}</span>
        <span className="font-body-md text-body-md text-on-surface-variant">{detalle}</span>
        {reintentar && (
          <button
            type="button"
            onClick={reintentar}
            className="self-start mt-space-xs font-label-md text-label-md uppercase text-secondary hover:text-on-surface transition-colors"
          >
            Reintentar ›
          </button>
        )}
      </div>
    </div>
  )
}

export function Vacio({ titulo, children }: { titulo: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-space-sm py-space-xl text-center">
      <span className="text-outline-variant">◆</span>
      <span className="font-headline-sm text-headline-sm text-on-surface">{titulo}</span>
      {children && <div className="font-body-md text-body-md text-on-surface-variant max-w-md">{children}</div>}
    </div>
  )
}
