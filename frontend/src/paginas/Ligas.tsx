// Las ligas en juego (/ligas): todas o en las que estoy, por zona, y el acceso a los clasificados.

import { useState } from 'react'
import { Link } from 'react-router'
import { useLigasAbiertas, useMiCuenta, useTablaGeneral, useTiendasActivas, useTiendasSeguidas } from '../api/consultas'
import { useSesion } from '../api/useSesion'
import { TarjetaLiga } from '../componentes/TarjetaLiga'
import { useTitulo } from '../layout/useTitulo'
import { filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { CampoBusqueda, FiltroZona, Pestanas } from '../ui/filtros'
import { normalizar } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { urlLogo } from '../ui/tiendas'

export function Ligas() {
  useTitulo('Ligas')
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const miId = useMiCuenta({ enabled: esJugador }).data?.jugadorId
  const ligas = useLigasAbiertas()
  const { data: tiendas = [] } = useTiendasActivas()
  const { primero } = useTiendasSeguidas()
  const [vista, setVista] = useState<'todas' | 'mias'>('todas')
  const [busca, setBusca] = useState('')
  const [zona, setZona] = useState('')

  const lista = primero(ligas.data ?? [], (t) => t.liga.tiendaId).map((tabla) => ({ tabla, tienda: tiendas.find((t) => t.id === tabla.liga.tiendaId) }))
    .filter(({ tabla: { liga, filas }, tienda }) =>
      (vista === 'todas' || filas.some((f) => f.jugadorId === miId))
      && (!zona || tienda?.provincia === zona)
      && normalizar(`${liga.nombre} ${liga.tienda}`).includes(normalizar(busca.trim())))

  return (
    <div className="contenedor py-space-xl flex flex-col gap-7">
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">Ligas</h1>
      <Link to="/clasificados" className="flex items-center justify-between gap-3 min-h-14 px-4 bg-gradient-to-r from-secondary-container to-surface-container-low to-75% text-[15px] text-on-surface hover:brightness-125">
        <span><strong className="font-semibold">Clasificados</strong> al Nacional y al Cónclave</span>
        <Icono nombre="chevron_right" className="text-primary" />
      </Link>
      {esJugador && <Pestanas etiqueta="Qué ligas ver" valor={vista} elegir={setVista}
        opciones={[{ valor: 'todas', texto: 'Todas' }, { valor: 'mias', texto: 'Mis ligas' }]} />}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <CampoBusqueda etiqueta="Buscar liga o tienda" texto="Liga o tienda" valor={busca} cambiar={setBusca} className="flex-[1_1_300px] md:max-w-105" />
        <FiltroZona zona={zona} elegir={setZona} />
      </div>
      {ligas.isPending ? <Cargando texto="Cargando las ligas…" />
        : ligas.isError ? <MensajeError error={ligas.error} reintentar={() => void ligas.refetch()} />
          : (
            <>
              <ul aria-label="Ligas" className="grid grid-cols-1 lg:grid-cols-2 gap-1 md:gap-3">
                {lista.map(({ tabla, tienda }) => (
                  <li key={tabla.liga.id}>
                    <TarjetaLiga tabla={tabla} miId={miId} donde={[tabla.liga.tienda, tienda?.provincia].filter(Boolean).join(', ')}
                      logo={{ regla: tienda?.regla, subido: tienda && urlLogo(tienda) }} />
                  </li>
                ))}
                {vista === 'todas' && !busca && !zona && <Entretienda />}
              </ul>
              {lista.length === 0 && <Vacio titulo={busca || zona ? 'No hay ligas con esos filtros' : vista === 'mias' ? 'No estás en ninguna liga' : 'Todavía no hay ligas en juego'} />}
            </>
          )}
    </div>
  )
}

/** El Torneo Entretienda suma varias ligas y tiene su propia página. Sin ninguno armado no aparece. */
function Entretienda() {
  const { data } = useTablaGeneral()
  if (!data?.entretienda) return null
  return (
    <li>
      <Link to="/entretienda" className={`h-full flex items-center gap-4 md:gap-5 p-4.5 transition-colors ${filaClara(false)}`}>
        <img src="/lairen.webp" alt="" className="h-11 w-11 md:h-16 md:w-16 object-contain" />
        <span className="flex-1 min-w-0">
          <span className="block font-headline-sm text-2xl text-on-surface">{data.entretienda.nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{[...new Set(data.entretienda.ligas.map((l) => l.tienda))].join(', ')}</span>
        </span>
        {data.filas[0] && (
          <span className="flex-none max-w-30 text-right font-body-sm text-body-sm text-on-surface-variant">
            Primero<span className="block text-[15px] font-semibold text-on-surface">{data.filas[0].jugador.nombre}</span>
          </span>
        )}
      </Link>
    </li>
  )
}
