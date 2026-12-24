// Panel de la tienda → Eventos (/admin/tienda/eventos): los próximos y los anteriores.

import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useEventosDeMiTienda } from '../../api/consultas'
import type { EventoDeTienda } from '../../api/tipos'
import { usePuede } from '../../api/useSesion'
import { DiaEvento } from '../../componentes/FilaEvento'
import { useTitulo } from '../../layout/useTitulo'
import { porJugar } from '../../torneo/evento'
import { AVISO, BOTON_PRINCIPAL, filaClara, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Pestanas } from '../../ui/filtros'
import { diaMes, momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { MisEventos } from '../juez/MisEventos'
import { Corona } from './piezas'

/** El juez tiene la suya. */
export function Eventos() {
  return usePuede('EVENTOS') ? <DeLaTienda /> : <MisEventos />
}

function DeLaTienda() {
  useTitulo('Eventos')
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso
  const [ver, setVer] = useState<'proximos' | 'anteriores'>('proximos')
  const eventos = useEventosDeMiTienda({ terminados: ver === 'anteriores' })
  const lista = ver === 'proximos' ? porJugar(eventos.data ?? []) : (eventos.data ?? []).filter((e) => e.estado === 'TERMINADA')
  return (
    <div className="flex flex-col gap-4.5 md:gap-7">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4.5">
        <h1 className={TITULO}>Eventos</h1>
        <Link to="nuevo" className={BOTON_PRINCIPAL}>Crear evento</Link>
      </div>
      <Pestanas etiqueta="Qué ver" valor={ver} elegir={setVer}
        opciones={[{ valor: 'proximos', texto: 'Próximos' }, { valor: 'anteriores', texto: 'Anteriores' }]} />
      {aviso && ver === 'proximos' && <p role="status" className={AVISO}>{aviso}</p>}
      {eventos.isPending ? <Cargando /> : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
        : !lista.length ? <Vacio titulo={ver === 'proximos' ? 'No hay eventos por jugar' : 'Todavía no terminó ningún evento'} />
          : (
            <ul aria-label={ver === 'proximos' ? 'Próximos' : 'Anteriores'} className="flex flex-col gap-1">
              {lista.map((e) => <li key={e.id}>{ver === 'proximos' ? <FilaProximo evento={e} /> : <Anterior evento={e} />}</li>)}
            </ul>
          )}
    </div>
  )
}

function comoViene(e: EventoDeTienda) {
  if (e.estado === 'EN_CURSO') {
    if (!e.ronda) return 'En juego'
    if (/^\d+$/.test(e.ronda)) return `En juego, ronda ${e.ronda} de ${e.rondasSuizas}`
    return `En juego, ${e.ronda === 'Semifinal' ? 'semifinales' : e.ronda.toLowerCase()}`
  }
  if (!e.publicado) return 'Inscripción sin abrir'
  return [e.inicio && momentoArgentina(e.inicio).hora, `${e.anotados} de ${e.cupo} anotados`].filter(Boolean).join(', ')
}

export function FilaProximo({ evento: e }: { evento: EventoDeTienda }) {
  const enJuego = e.estado === 'EN_CURSO'
  return (
    <Link to={`/admin/tienda/eventos/${e.id}${e.publicado ? '' : '/editar'}`} className={`flex items-center gap-4 md:gap-6 p-3.5 md:p-4.5 transition-colors ${filaClara(enJuego)}`}>
      <DiaEvento inicio={e.inicio} dia={e.dia} />
      <span className="flex-1 min-w-0">
        <span className="block font-headline-sm text-xl md:text-[23px] leading-[1.2] text-on-surface">{e.nombre}</span>
        <span className={`block pt-0.5 text-sm leading-[19px] ${enJuego ? 'text-primary-fixed' : 'text-on-surface-variant'}`}>{comoViene(e)}</span>
      </span>
      <Icono nombre="chevron_right" className="text-outline" />
    </Link>
  )
}

function Anterior({ evento: e }: { evento: EventoDeTienda }) {
  return (
    <Link to={`${e.id}`} className={`flex items-center gap-4 min-h-17 px-3.5 py-2.5 md:px-4.5 transition-colors ${filaClara(false)}`}>
      <span className="flex-1 min-w-0">
        <span className="block font-headline-sm text-xl md:text-[23px] leading-[1.2] text-on-surface">{e.nombre}</span>
        <span className="block pt-0.5 text-sm leading-[19px] text-on-surface-variant">{[diaMes(e.dia, true), `${e.jugaron} jugadores`].filter(Boolean).join(', ')}</span>
      </span>
      {e.campeon && <span className="flex items-center gap-1.5 text-[15px] font-bold text-primary"><Corona /> {e.campeon}</span>}
    </Link>
  )
}
