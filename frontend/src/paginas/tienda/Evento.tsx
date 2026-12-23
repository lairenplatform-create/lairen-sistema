// Un evento de la tienda (/admin/tienda/eventos/:eventoId): antes de empezar, los anotados; después, las mesas, la ronda,
// el corte, las llaves y el final. El juez tiene la suya; el admin usa esta, con los jugadores y los premios del juez abajo.

import { useState } from 'react'
import { useListaEvento, useRondas } from '../../api/consultas'
import type { InscripcionesTienda, Rondas } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { esDelTop } from '../../torneo/evento'
import { SUBTITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { EventoDelJuez } from '../juez/Evento'
import { Jugadores } from '../juez/Jugadores'
import { Premios } from '../juez/Premios'
import { Antes } from './Antes'
import { Corte } from './Corte'
import { DelJuez } from './DelJuez'
import { Fin } from './Fin'
import { Llaves } from './Llaves'
import { Mesas } from './Mesas'
import { CabeceraEvento } from './piezas'
import { Ronda } from './Ronda'

export function Evento() {
  const id = useIdParam('eventoId')
  const lista = useListaEvento(id)
  const esJuez = useSesion()?.rol === 'JUEZ'
  useTitulo(lista.data?.evento.nombre ?? 'Evento')
  if (id === undefined) return <Vacio titulo="No existe ese evento" />
  if (lista.isPending) return <Cargando />
  if (lista.isError) return <MensajeError error={lista.error} reintentar={() => void lista.refetch()} />
  if (esJuez) return <EventoDelJuez lista={lista.data} />
  return lista.data.abierta ? <Antes datos={lista.data} /> : <EnJuego id={id} lista={lista.data} />
}

function EnJuego({ id, lista }: { id: number; lista: InscripcionesTienda }) {
  const esAdmin = useSesion()?.rol === 'ADMIN'
  const rondas = useRondas(id)
  if (rondas.isPending) return <Cargando />
  if (rondas.isError) return <MensajeError error={rondas.error} reintentar={() => void rondas.refetch()} />
  return (
    <div className="flex flex-col gap-5 md:gap-7">
      <CabeceraEvento evento={rondas.data.evento} volver=".." />
      <Momento datos={rondas.data} />
      {esAdmin && rondas.data.evento.estado === 'EN_CURSO' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-9 lg:gap-14 items-start pt-6">
          <section aria-label="Mazos y sanciones" className="flex flex-col gap-3.5">
            <h2 className={SUBTITULO}>Mazos y sanciones</h2>
            <Jugadores lista={lista} sanciones={rondas.data.sanciones} buscar="" />
          </section>
          <Premios evento={rondas.data.evento} jugadores={rondas.data.jugadores} />
        </div>
      ) : <DelJuez datos={rondas.data} />}
    </div>
  )
}

function Momento({ datos }: { datos: Rondas }) {
  const [verCorte, setVerCorte] = useState<boolean | null>(null) // null: todavía no eligió
  const { evento, borrador, siguiente } = datos
  const repechaje = evento.tipo === 'REPECHAJE' // es todo por sorteo: no hay puestos
  if (siguiente === 'TERMINADA') return <Fin datos={datos} />
  if (borrador && (repechaje || !esDelTop(borrador))) return <Mesas datos={datos} />
  if (datos.rondas.some(esDelTop)) return <Llaves datos={datos} />
  const tocaElCorte = !!borrador || (siguiente === 'GENERAR' && !/^Ronda \d+$/.test(datos.etiquetaSiguiente ?? ''))
  if (tocaElCorte && !repechaje && (verCorte ?? !!borrador)) return <Corte datos={datos} volver={() => setVerCorte(false)} />
  return <Ronda datos={datos} alCorte={tocaElCorte && !repechaje ? () => setVerCorte(true) : undefined} />
}
