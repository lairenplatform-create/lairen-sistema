// Panel de la tienda → Ligas (/admin/tienda/ligas): las que están en curso y las anteriores.

import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useMisLigas } from '../../api/consultas'
import type { LigaDeTienda } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Arcos } from '../../ui/Arcos'
import { AVISO, BOTON_PRINCIPAL, filaClara, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Pestanas } from '../../ui/filtros'
import { momentoArgentina } from '../../ui/formato'
import { Corona } from './piezas'

export function Ligas() {
  useTitulo('Ligas')
  const ligas = useMisLigas()
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso
  const [ver, setVer] = useState<'curso' | 'anteriores'>('curso')
  const lista = ligas.data?.filter((l) => l.cerrada === (ver === 'anteriores')) ?? []
  return (
    <div className="flex flex-col gap-4.5 md:gap-7">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <h1 className={TITULO}>Ligas</h1>
        <Link to="nueva" className={BOTON_PRINCIPAL}>Crear liga</Link>
      </div>
      <Pestanas etiqueta="Qué ver" valor={ver} elegir={setVer}
        opciones={[{ valor: 'curso', texto: 'En curso' }, { valor: 'anteriores', texto: 'Anteriores' }]} />
      {aviso && ver === 'curso' && <p role="status" className={AVISO}>{aviso}</p>}
      {ligas.isPending ? <Cargando /> : ligas.isError ? <MensajeError error={ligas.error} reintentar={() => void ligas.refetch()} />
        : !lista.length ? ver === 'curso' ? <p className="text-[15px] leading-[22px] text-on-surface-variant">Todavía no tenés ligas en curso.</p> : <Vacio titulo="Todavía no cerraste ninguna liga" />
          : (
            <ul aria-label={ver === 'curso' ? 'En curso' : 'Anteriores'} className="flex flex-col gap-1">
              {lista.map((l) => <li key={l.id}><Fila liga={l} /></li>)}
            </ul>
          )}
    </div>
  )
}

function comoViene(l: LigaDeTienda) {
  const jugadas = l.fechas.filter((f) => f.estado === 'TERMINADA').length
  if (l.cerrada) return `${jugadas} fechas, ${l.jugadores} jugadores`
  if (l.estado === 'PENDIENTE') return `${l.fechas.length} fechas. Esperando que la apruebe un admin.`
  if (l.estado === 'RECHAZADO') return `No la aprobaron: ${l.motivoRechazo}`
  const sigue = l.fechas.find((f) => f.estado !== 'TERMINADA')?.inicio
  return `${jugadas} de ${l.fechas.length} fechas jugadas.${sigue ? ` Sigue el ${momentoArgentina(sigue).largo.toLowerCase()}.` : ''}`
}

function Fila({ liga: l }: { liga: LigaDeTienda }) {
  return (
    <Link to={`${l.id}`} className={`flex items-center justify-between gap-4 px-3.5 py-4 md:px-6 md:py-5 transition-colors ${filaClara(false)}`}>
      <span className="flex-1 min-w-0 flex flex-col gap-2.5">
        <span className="font-headline-sm text-[22px] md:text-[26px] leading-[1.2]">{l.nombre}</span>
        {!l.cerrada && <Arcos liga={l} medida="w-3.5 h-[18px]" />}
        <span className={`text-sm leading-[19px] ${l.estado === 'RECHAZADO' ? 'text-error' : 'text-on-surface-variant'}`}>{comoViene(l)}</span>
      </span>
      {l.primero && (
        <span className="flex-none max-w-[40%] text-right text-[13px] leading-[18px] text-on-surface-variant">
          {l.cerrada ? 'Campeón' : 'Primero'}
          <span className={`flex items-center justify-end gap-[7px] pt-0.5 text-[15px] leading-5 font-bold ${l.cerrada ? 'text-primary' : 'text-on-surface'}`}>{l.cerrada && <Corona />}{l.primero}</span>
        </span>
      )}
    </Link>
  )
}
