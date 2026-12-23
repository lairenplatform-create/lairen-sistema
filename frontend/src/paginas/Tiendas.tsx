// Las tiendas (/tiendas), con buscador y filtro por zona, y la invitación a registrar una.

import { useState } from 'react'
import { Link } from 'react-router'
import { useTiendasActivas, useTiendasSeguidas } from '../api/consultas'
import { useSesion } from '../api/useSesion'
import { useTitulo } from '../layout/useTitulo'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../ui/clases'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { CampoBusqueda, FiltroZona, Pestanas } from '../ui/filtros'
import { normalizar } from '../ui/formato'
import { Icono } from '../ui/Icono'
import { ArcoTienda } from '../ui/LogoTienda'
import { cuandoJuega, dondeQueda, lugarDe, urlLogo } from '../ui/tiendas'

export function Tiendas() {
  useTitulo('Tiendas')
  const tiendas = useTiendasActivas()
  const { sigo, primero } = useTiendasSeguidas()
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const [mias, setMias] = useState(false)
  const [busca, setBusca] = useState('')
  const [zona, setZona] = useState('')
  const lista = primero(tiendas.data ?? [], (t) => t.id).filter((t) => (mias ? sigo(t.id) : (!zona || t.provincia === zona)
    && normalizar(`${t.nombre} ${lugarDe(t)} ${t.direccion ?? ''}`).includes(normalizar(busca.trim()))))

  return (
    <div className="contenedor pt-5 pb-8 md:py-10 flex flex-col gap-4 md:gap-6">
      <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">Tiendas</h1>
      {esJugador && <Pestanas etiqueta="Qué tiendas ver" valor={mias ? 'mias' : 'todas'} elegir={(v) => setMias(v === 'mias')}
        opciones={[{ valor: 'todas', texto: 'Todas' }, { valor: 'mias', texto: 'Las que sigo' }]} />}
      {!mias && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <CampoBusqueda etiqueta="Buscar tienda o lugar" texto="Tienda o lugar" valor={busca} cambiar={setBusca} className="flex-[1_1_300px] md:max-w-105" />
          <FiltroZona zona={zona} elegir={setZona} />
        </div>
      )}
      {tiendas.isPending ? <Cargando /> : tiendas.isError ? (
        <MensajeError error={tiendas.error} reintentar={() => void tiendas.refetch()} />
      ) : lista.length === 0 ? (
        <Vacio titulo={mias ? 'No seguís ninguna tienda' : 'No hay tiendas con esos filtros'}>
          <p className="pb-4">{mias ? 'Seguí una y sus eventos aparecen primero en tu inicio.' : 'Probá con otra zona u otro nombre.'}</p>
          <button type="button" onClick={() => { setMias(false); setBusca(''); setZona('') }} className={BOTON_SECUNDARIO}>{mias ? 'Ver todas' : 'Sacar filtros'}</button>
        </Vacio>
      ) : (
        <ul aria-label="Tiendas" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1 md:gap-3">
          {lista.map((t) => (
            <li key={t.id}>
              <Link to={`/tiendas/${t.id}`} className={`h-full flex items-center gap-4 md:gap-5 p-3.5 md:p-5 transition-colors ${filaClara(false)}`}>
                <ArcoTienda sigo={sigo(t.id)} regla={t.regla} subido={urlLogo(t)} />
                <span className="flex-1 min-w-0 font-body-md text-body-md text-on-surface-variant">
                  <span className="block font-headline-sm text-[22px] md:text-2xl font-semibold text-on-surface">{t.nombre}</span>
                  {dondeQueda(t)}
                  {t.diaJuego && <span className="block">{cuandoJuega(t.diaJuego)}</span>}
                  {sigo(t.id) && <span className="block font-bold text-primary">La seguís</span>}
                </span>
                <Icono nombre="chevron_right" className="text-outline" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-5 p-4 md:px-space-xl md:py-space-lg bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
        <div>
          <h2 className="font-headline-sm text-[26px] leading-8 font-semibold text-on-surface">¿Tenés una tienda?</h2>
          <p className="text-[15px] text-on-surface-variant">Registrala y armá tus torneos y tu liga acá.</p>
        </div>
        <Link to="/tiendas/registrar" className={`${BOTON_PRINCIPAL} w-full sm:w-auto`}>Registrar mi tienda</Link>
      </div>
    </div>
  )
}
