// Las ligas en juego (/ligas): todas o en las que estoy, por zona, y el acceso a los clasificados. El Entretienda es una más.

import { useState } from 'react'
import { Link } from 'react-router'
import { useMiCuenta, useResumenGeneral, useResumenLigas, useTemporadas, useTiendasActivas, useTiendasSeguidas } from '../api/consultas'
import { useSesion } from '../api/useSesion'
import { EnLista, TarjetaLiga } from '../componentes/TarjetaLiga'
import { useTitulo } from '../layout/useTitulo'
import { enFila } from '../torneo/liga'
import { BOTON_SECUNDARIO } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { CampoBusqueda, FiltroZona, Pestanas } from '../ui/filtros'
import { normalizar } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { urlLogo } from '../ui/tiendas'

export function Ligas() {
  useTitulo('Ligas')
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const miId = useMiCuenta({ enabled: esJugador }).data?.jugadorId
  const ligas = useResumenLigas()
  const general = useResumenGeneral().data
  const anio = useTemporadas().data?.find((t) => t.abierta)?.anio
  const { data: tiendas = [] } = useTiendasActivas()
  const { primero } = useTiendasSeguidas()
  const [mias, setMias] = useState(false)
  const [busca, setBusca] = useState('')
  const [zona, setZona] = useState('')
  const zonaDe = (tiendaId: number) => tiendas.find((t) => t.id === tiendaId)?.provincia
  const entra = (texto: string, zonas: (string | null | undefined)[], jugadores: number[]) => (mias ? jugadores.includes(miId ?? 0)
    : (!zona || zonas.includes(zona)) && normalizar(texto).includes(normalizar(busca.trim())))

  const lista = primero(ligas.data ?? [], (t) => t.liga.tiendaId)
    .filter(({ liga, filas }) => entra(`${liga.nombre} ${liga.tienda}`, [zonaDe(liga.tiendaId)], filas.map((f) => f.jugadorId)))
  const especial = general?.entretienda
  const verEspecial = !!especial && entra(`${especial.nombre} ${especial.ligas.map((l) => l.tienda).join(' ')}`,
    especial.ligas.map((l) => zonaDe(l.tiendaId)), general.filas.map((f) => f.jugador.id))
  const semanas = general?.filas[0]?.semanas.length ?? 0

  return (
    <div className="contenedor pt-5 pb-8 md:py-10 flex flex-col gap-4 md:gap-6">
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">Ligas</h1>
      <Link to="/clasificados" className="flex items-center justify-between gap-3 min-h-14 px-4 bg-gradient-to-r from-secondary-container to-surface-container-low to-75% text-[15px] text-on-surface hover:brightness-125">
        <span><strong className="font-semibold">Clasificados</strong> al Nacional {anio} y al Cónclave</span>
        <Icono nombre="chevron_right" className="text-primary" />
      </Link>
      {esJugador && <Pestanas etiqueta="Qué ligas ver" valor={mias ? 'mias' : 'todas'} elegir={(v) => setMias(v === 'mias')}
        opciones={[{ valor: 'todas', texto: 'Todas' }, { valor: 'mias', texto: 'Mis ligas' }]} />}
      {!mias && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <CampoBusqueda etiqueta="Buscar liga o tienda" texto="Liga o tienda" valor={busca} cambiar={setBusca} className="flex-[1_1_300px] md:max-w-105" />
          <FiltroZona zona={zona} elegir={setZona} />
        </div>
      )}
      {ligas.isPending ? <Cargando texto="Cargando las ligas…" />
        : ligas.isError ? <MensajeError error={ligas.error} reintentar={() => void ligas.refetch()} />
          : lista.length === 0 && !verEspecial ? (
            mias ? <Vacio titulo="Todavía no jugás ninguna liga">Aparecen acá cuando termina tu primera fecha.</Vacio>
              : busca || zona ? (
                <Vacio titulo="No hay ligas con esos filtros">
                  <p className="pb-4">Probá con otra zona u otro nombre.</p>
                  <button type="button" onClick={() => { setBusca(''); setZona('') }} className={BOTON_SECUNDARIO}>Sacar filtros</button>
                </Vacio>
              ) : <Vacio titulo="Todavía no hay ligas en juego" />
          ) : (
            <ul aria-label="Ligas" className="grid grid-cols-1 lg:grid-cols-2 gap-1 md:gap-3">
              {lista.map((tabla) => {
                const tienda = tiendas.find((t) => t.id === tabla.liga.tiendaId)
                return (
                  <li key={tabla.liga.id}>
                    <TarjetaLiga tabla={tabla} miId={miId} donde={[tabla.liga.tienda, tienda?.provincia].filter(Boolean).join(', ')}
                      logo={{ regla: tienda?.regla, subido: tienda && urlLogo(tienda) }} />
                  </li>
                )
              })}
              {verEspecial && (
                <li>
                  <EnLista to="/entretienda" nombre={especial.nombre} donde={enFila(especial.ligas.map((l) => l.tienda))} miId={miId}
                    logo={<img src="/lairen.webp" alt="" className="h-11 w-11 md:h-16 md:w-16 object-contain" />}
                    filas={general.filas.map((f) => ({ jugadorId: f.jugador.id, nombre: f.jugador.nombre, posicion: f.posicion, total: f.total }))}>
                    <span className="font-body-sm text-body-sm text-on-surface-variant">{semanas === 1 ? 'Va 1 semana' : `Van ${semanas} semanas`}</span>
                  </EnLista>
                </li>
              )}
            </ul>
          )}
    </div>
  )
}
