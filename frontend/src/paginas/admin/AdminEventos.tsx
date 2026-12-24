// Admin → Eventos: los que faltan jugar de todas las tiendas. Tocar uno es editarlo.

import { useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { useEventosDelAdmin, useTodasLasTiendas } from '../../api/consultas'
import type { EventoDelAdmin } from '../../api/tipos'
import { DiaEvento } from '../../componentes/FilaEvento'
import { useTitulo } from '../../layout/useTitulo'
import { ESPECIALES, rondaDe } from '../../torneo/evento'
import { AVISO, BOTON_PRINCIPAL, filaClara, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { Selector } from '../tienda/campos'
import { cuantosPases, NOMBRE_DESTINO } from './CamposDelAdmin'

export function AdminEventos() {
  useTitulo('Eventos')
  const eventos = useEventosDelAdmin()
  const tiendas = useTodasLasTiendas().data?.filter((t) => !t.convencion) ?? []
  const [tienda, setTienda] = useState('')
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso
  const lista = eventos.data?.filter((e) => !tienda || e.tiendaId === Number(tienda)) ?? []
  return (
    <div className="max-w-[820px] flex flex-col gap-4.5 md:gap-7">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4.5">
        <h1 className={TITULO}>Eventos</h1>
        <Link to="nuevo" state={{ tienda }} className={BOTON_PRINCIPAL}>Crear evento</Link>
      </div>
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      <Atajo to="/admin/entretienda"><strong>Torneos Entretienda</strong>, la tabla general de varias ligas</Atajo>
      <Atajo to="/admin/clasificados"><strong>Clasificados</strong> al Nacional y al Cónclave, para bajar en Excel</Atajo>
      <div className="md:w-70">
        <Selector etiqueta="Tienda" valor={tienda} cambiar={setTienda}>
          <option value="">Todas las tiendas</option>
          {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </Selector>
      </div>
      {eventos.isPending ? <Cargando /> : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
        : !lista.length ? <p className="text-[15px] leading-[22px] text-on-surface-variant">{tienda ? 'Esta tienda no tiene eventos próximos.' : 'No hay eventos próximos.'}</p> : (
          <ul aria-label="Eventos" className="flex flex-col gap-1">{lista.map((e) => <li key={e.id}><Fila evento={e} /></li>)}</ul>
        )}
    </div>
  )
}

function Atajo({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="flex items-center justify-between gap-3 min-h-14 px-4 py-2 bg-[linear-gradient(90deg,#4a3813,#1b1b20_70%)] text-[15px] leading-5 hover:brightness-125">
      <span>{children}</span><Icono nombre="chevron_right" className="flex-none text-primary" />
    </Link>
  )
}

function comoViene(e: EventoDelAdmin) {
  return [
    e.tienda, e.estado === 'EN_CURSO' ? `se juega ahora${rondaDe(e)}` : e.publicado ? `${e.anotados} de ${e.cupo} anotados` : 'sin publicar',
    e.jueces.length > 0 && (e.jueces.length === 1 ? '1 juez' : `${e.jueces.length} jueces`),
    e.pasesDestino && `${cuantosPases(e.cupos)} al ${NOMBRE_DESTINO[e.pasesDestino]}${e.pasesExtra ? ` (${e.pasesExtra} de más)` : ''}`,
  ].filter(Boolean).join(', ')
}

/** Uno que ya empezó no se edita: se mira, y si es de los suyos lo puede llevar. */
function Fila({ evento: e }: { evento: EventoDelAdmin }) {
  const enJuego = e.estado === 'EN_CURSO'
  const a = !enJuego ? `${e.id}/editar` : ESPECIALES.includes(e.tipo) ? `${e.id}` : `/eventos/${e.id}`
  return (
    <Link to={a} className={`flex items-center gap-4 md:gap-6 p-3.5 md:p-4.5 transition-colors ${filaClara(enJuego)}`}>
      <DiaEvento inicio={e.inicio} dia={e.dia} />
      <span className="flex-1 min-w-0">
        <span className="block font-headline-sm text-xl md:text-[23px] leading-[1.2] text-on-surface">{e.nombre}</span>
        <span className={`block pt-0.5 md:pt-1 text-sm leading-[19px] ${enJuego ? 'text-primary-fixed' : 'text-on-surface-variant'}`}>{comoViene(e)}</span>
      </span>
      <Icono nombre="chevron_right" className="flex-none text-outline" />
    </Link>
  )
}
