// Piezas de las pantallas de eventos de la tienda.

import type { ReactNode } from 'react'
import { ApiError } from '../../api/cliente'
import type { EventoAdmin } from '../../api/tipos'
import { ALERTA, TITULO } from '../../ui/clases'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { Volver } from '../../ui/Volver'

export function CabeceraEvento({ evento, volver, children }: { evento: EventoAdmin; volver: string; children?: ReactNode }) {
  const m = evento.inicio ? momentoArgentina(evento.inicio) : null
  return (
    <header className="flex flex-col gap-2">
      <div className="pb-1.5"><Volver to={volver} /></div>
      {m && <span className="text-[15px] leading-[22px] text-primary-fixed">{m.largo}, {m.hora}</span>}
      <h1 className={TITULO}>{evento.nombre}</h1>
      {children}
    </header>
  )
}

/** El error del back, debajo del botón que falló. */
export function Falla({ error }: { error: unknown }) {
  if (!error) return null
  return <p role="alert" className={ALERTA}>{error instanceof ApiError ? [error.message, ...Object.values(error.errores)].join(' ') : 'No se pudo hacer. Probá de nuevo.'}</p>
}

export function Corona({ className = 'text-[18px]' }: { className?: string }) {
  return <><Icono nombre="crown" relleno className={`text-primary ${className}`} /><span className="sr-only">Ganó</span></>
}
