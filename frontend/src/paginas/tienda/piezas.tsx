// Piezas de las pantallas de eventos de la tienda.

import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../api/cliente'
import { useBorrarEvento } from '../../api/consultas'
import type { EventoAdmin } from '../../api/tipos'
import { ALERTA, BOTON_PELIGRO, BOTON_SECUNDARIO, TITULO } from '../../ui/clases'
import { inicial, momentoArgentina } from '../../ui/formato'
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

/** La inicial en un arco; `apagado`, el que todavía no aceptó. */
export function Avatar({ nombre, apagado = false }: { nombre: string; apagado?: boolean }) {
  return (
    <span aria-hidden="true" className={`flex-none w-10 h-12 grid place-items-center rounded-t-full border-[1.5px] bg-[radial-gradient(80%_60%_at_50%_100%,#4a3813,#17130c)] font-headline-sm text-[22px] font-semibold ${apagado ? 'border-outline-variant text-outline' : 'border-primary text-primary'}`}>
      {inicial(nombre)}
    </span>
  )
}

/** El error del back, debajo del botón que falló. */
export function Falla({ error }: { error: unknown }) {
  if (!error) return null
  return <p role="alert" className={ALERTA}>{error instanceof ApiError ? [error.message, ...Object.values(error.errores)].join(' ') : 'No se pudo hacer. Probá de nuevo.'}</p>
}

/** Cancelar un evento que no empezó, preguntando antes. Lo usan la tienda y el admin (que también le avisa a la tienda). */
export function Cancelar({ evento: v, admin = false }: { evento: Pick<EventoAdmin, 'id' | 'nombre' | 'publicado' | 'tienda'> & { anotados: number }; admin?: boolean }) {
  const navegar = useNavigate()
  const borrar = useBorrarEvento(admin)
  const [seguro, setSeguro] = useState(false)
  if (!seguro) return <button type="button" onClick={() => setSeguro(true)} className={`${BOTON_PELIGRO} md:self-start`}>Cancelar evento</button>
  const aQuien = !v.publicado ? 'Todavía no lo vio nadie.' : !v.anotados ? (admin ? `Le avisamos a ${v.tienda} por mail.` : 'No hay anotados.')
    : `${v.anotados === 1 ? 'Hay 1 anotado. Le' : `Hay ${v.anotados} anotados. Les`} avisamos por mail${admin ? `, y también a ${v.tienda}` : ''}.`
  return (
    <div role="alertdialog" aria-label={`¿Cancelás ${v.nombre}?`} className="flex flex-col gap-3.5 p-4 bg-surface-container-low">
      <p className="text-[15px] leading-[22px]">¿Cancelás {v.nombre}? {aQuien}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={borrar.isPending} className={`${BOTON_PELIGRO} flex-[1_1_120px]`}
          onClick={() => borrar.mutate(v.id, { onSuccess: () => void navegar(admin ? '/admin/eventos' : '/admin/tienda/eventos', { state: { aviso: `${v.nombre} quedó cancelado.` } }) })}>Sí, cancelarlo</button>
        <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} flex-[1_1_80px]`}>No</button>
      </div>
      <Falla error={borrar.error} />
    </div>
  )
}

export function Corona({ className = 'text-[18px]' }: { className?: string }) {
  return <><Icono nombre="crown" relleno className={`text-primary ${className}`} /><span className="sr-only">Ganó</span></>
}
