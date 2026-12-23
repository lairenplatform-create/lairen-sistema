// Un evento de la tienda (/admin/tienda/eventos/:eventoId): antes de empezar, los anotados; después, las mesas, la ronda,
// el corte, las llaves y el final. El juez y el admin usan la misma, con las sanciones y los premios del juez abajo.

import { useState } from 'react'
import { useListaEvento, useRondas } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { esDelTop } from '../../torneo/evento'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { PremiosDelJuez } from '../admin/PremiosDelJuez'
import { SancionesPanel } from '../admin/SancionesPanel'
import { Antes } from './Antes'
import { Corte } from './Corte'
import { Fin } from './Fin'
import { Llaves } from './Llaves'
import { Mesas } from './Mesas'
import { CabeceraEvento, Falla } from './piezas'
import { Ronda } from './Ronda'

export function Evento() {
  const id = useIdParam('eventoId')
  const lista = useListaEvento(id)
  useTitulo(lista.data?.evento.nombre ?? 'Evento')
  if (id === undefined) return <Vacio titulo="No existe ese evento" />
  if (lista.isPending) return <Cargando />
  if (lista.isError) return <MensajeError error={lista.error} reintentar={() => void lista.refetch()} />
  return lista.data.abierta ? <Antes datos={lista.data} /> : <EnJuego id={id} />
}

function EnJuego({ id }: { id: number }) {
  const rondas = useRondas(id)
  if (rondas.isPending) return <Cargando />
  if (rondas.isError) return <MensajeError error={rondas.error} reintentar={() => void rondas.refetch()} />
  return (
    <div className="flex flex-col gap-5 md:gap-7">
      <CabeceraEvento evento={rondas.data.evento} volver=".." />
      <Momento datos={rondas.data} />
      <DelJuez datos={rondas.data} />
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

/** shortcut: las sanciones y los premios del juez van acá abajo hasta que tengan sus pantallas (juez y admin de la maqueta) */
function DelJuez({ datos }: { datos: Rondas }) {
  const rol = useSesion()?.rol
  const [error, setError] = useState<unknown>(null)
  if (rol === 'TIENDA' || datos.evento.estado !== 'EN_CURSO') return null
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start pt-6">
      <Falla error={error} />
      <SancionesPanel id={datos.evento.id} datos={datos} avisarError={setError} />
      <PremiosDelJuez id={datos.evento.id} jugadores={datos.jugadores} avisarError={setError} />
    </div>
  )
}
