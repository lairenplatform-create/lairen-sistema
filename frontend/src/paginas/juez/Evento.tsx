// Un evento en modo juez: el tiempo, las mesas, los jugadores y los premios. Las rondas las arma la tienda.

import { useState } from 'react'
import { useRondas, useTiendasActivas } from '../../api/consultas'
import type { EventoAdmin, InscripcionesTienda, Rondas } from '../../api/tipos'
import { esDelTop } from '../../torneo/evento'
import { nombreLlave } from '../../torneo/top'
import { SUBTITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { CampoBusqueda, Pestanas } from '../../ui/filtros'
import { Fin } from '../tienda/Fin'
import { LasMesas } from '../tienda/LasMesas'
import { CabeceraEvento } from '../tienda/piezas'
import { Tiempo } from '../tienda/Tiempo'
import { Jugadores } from './Jugadores'
import { Premios } from './Premios'

const TEXTO = 'text-[15px] leading-[22px] text-on-surface-variant'

export function EventoDelJuez({ lista }: { lista: InscripcionesTienda }) {
  const { evento } = lista
  const tienda = useTiendasActivas().data?.find((t) => t.id === evento.tiendaId)
  return (
    <div className="flex flex-col gap-5 md:gap-6">
      <CabeceraEvento evento={evento} volver="/admin/tienda/eventos">
        <p className={TEXTO}>{[evento.tienda, (evento.direccion ?? tienda?.direccion)?.split(',')[0]].filter(Boolean).join(', ')}</p>
      </CabeceraEvento>
      {lista.abierta ? <SinEmpezar lista={lista} /> : <Empezado lista={lista} />}
    </div>
  )
}

function Empezado({ lista }: { lista: InscripcionesTienda }) {
  const rondas = useRondas(lista.evento.id)
  if (rondas.isPending) return <Cargando />
  if (rondas.isError) return <MensajeError error={rondas.error} reintentar={() => void rondas.refetch()} />
  if (rondas.data.siguiente === 'TERMINADA') return <Fin datos={rondas.data} />
  return rondas.data.rondas.length ? <EnVivo lista={lista} datos={rondas.data} /> : <SinEmpezar lista={lista} />
}

function SinEmpezar({ lista }: { lista: InscripcionesTienda }) {
  const { evento, anotados } = lista
  return (
    <div className="max-w-[820px] flex flex-col gap-4">
      <p className={TEXTO}>Todavía no empezó. Cuando la tienda publique las mesas, aparecen acá.</p>
      <h2 className={SUBTITULO}>{anotados.length}{evento.cupo ? ` de ${evento.cupo}` : ''} {anotados.length === 1 && !evento.cupo ? 'anotado' : 'anotados'}</h2>
      <Jugadores lista={lista} sanciones={[]} buscar="" />
      <div className="pt-3"><Premios evento={evento} jugadores={[]} /></div>
    </div>
  )
}

type Vista = 'mesas' | 'jugadores' | 'premios'

function EnVivo({ lista, datos }: { lista: InscripcionesTienda; datos: Rondas }) {
  const [ver, setVer] = useState<Vista>('mesas')
  const [buscar, setBuscar] = useState('')
  const ultima = datos.rondas.at(-1)!
  const top = esDelTop(ultima)
  const conRival = ultima.mesas.filter((m) => m.b)
  const van = conRival.filter((m) => !m.enJuego).length
  const solo = (v: Vista) => (ver === v ? '' : 'max-lg:hidden')
  const evento: EventoAdmin = datos.evento
  return (
    <>
      <Tiempo datos={datos} corte={top} titulo={top ? nombreLlave(ultima.mesas.length)[0] : `Ronda ${ultima.etiqueta} de ${evento.rondasSuizas}`} van={van} total={conRival.length}>
        <p className={TEXTO}>Ya están todos los resultados. {datos.siguiente === 'TERMINAR' ? 'La tienda cierra el evento.' : 'La tienda arma la ronda que sigue.'}</p>
      </Tiempo>
      <div className="lg:hidden">
        <Pestanas etiqueta="Qué ver" valor={ver} elegir={setVer}
          opciones={[{ valor: 'mesas', texto: 'Mesas' }, { valor: 'jugadores', texto: 'Jugadores' }, { valor: 'premios', texto: 'Premios' }]} />
      </div>
      <CampoBusqueda etiqueta="Buscar mesa o jugador" texto="Mesa o jugador" valor={buscar} cambiar={setBuscar} className={ver === 'premios' ? 'max-lg:hidden' : ''} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-9 lg:gap-x-14 items-start">
        <section aria-label="Mesas" className={`flex flex-col gap-3.5 ${solo('mesas')}`}>
          <h2 className={`${SUBTITULO} max-lg:hidden`}>Mesas</h2>
          <LasMesas key={ultima.ronda} datos={datos} delJuez buscar={buscar} />
        </section>
        <section aria-label="Jugadores" className={`flex flex-col gap-4 lg:row-span-2 ${solo('jugadores')}`}>
          <h2 className={`${SUBTITULO} max-lg:hidden`}>Jugadores</h2>
          <Jugadores lista={lista} sanciones={datos.sanciones} buscar={buscar} />
        </section>
        <div className={`max-w-[560px] ${solo('premios')}`}><Premios evento={evento} jugadores={datos.jugadores} /></div>
      </div>
    </>
  )
}
