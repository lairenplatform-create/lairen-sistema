// /entretienda: el último Entretienda (B19), que suma varias ligas por semana. /entretienda/:id muestra otro.

import { useQueries } from '@tanstack/react-query'
import { useParams } from 'react-router'
import { claves, useEventosEnCurso, useTablaEntretienda, useTablaGeneral } from '../api/consultas'
import { api } from '../api/endpoints'
import type { TablaLiga } from '../api/tipos'
import { VistaLiga } from '../componentes/VistaLiga'
import { useTitulo } from '../layout/useTitulo'
import { enFila, fechasDe, puntosEn, reglasEnNumeros, renglonesDe } from '../torneo/liga'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'

export function Entretienda() {
  const { entretiendaId } = useParams()
  const id = entretiendaId === undefined ? undefined : Number(entretiendaId)
  const enVivo = (useEventosEnCurso().data?.length ?? 0) > 0
  const general = useTablaGeneral({ enVivo, enabled: id === undefined })
  const elegido = useTablaEntretienda(id)
  const consulta = id === undefined ? general : elegido
  const entretienda = consulta.data?.entretienda
  const ligas = useQueries({
    queries: (entretienda?.ligas ?? []).map((l) => ({ queryKey: claves.tablaLiga(l.id), queryFn: ({ signal }: { signal: AbortSignal }) => api.tablaLiga(l.id, { signal }) })),
  }).flatMap((c): TablaLiga[] => (c.data ? [c.data] : []))
  useTitulo(entretienda?.nombre ?? 'Torneo Entretienda')

  if (consulta.isPending) return <Cargando texto="Cargando la tabla…" />
  if (consulta.isError) return <MensajeError error={consulta.error} reintentar={() => void consulta.refetch()} />
  if (!entretienda) return <Vacio titulo="Todavía no hay ningún Entretienda" />

  const { filas, provisoria } = consulta.data
  const semanas = filas[0]?.semanas ?? [] // todos traen las mismas, aunque hayan faltado
  const semanaDe = new Map(semanas.flatMap((s) => s.eventos.map((e) => [e.eventoId, s.numero] as const)))
  // dos ligas de la misma tienda se distinguen por el nombre de la liga
  const nombreDe = (t: TablaLiga) => (entretienda.ligas.filter((l) => l.tiendaId === t.liga.tiendaId).length > 1 ? t.liga.nombre : t.liga.tienda)
  const tiendaDe = new Map(ligas.flatMap((t) => t.liga.fechas.map((f) => [f.id, nombreDe(t)] as const)))
  const fechas = ligas.flatMap((t) => fechasDe(t).flatMap((f) => {
    const semana = semanaDe.get(f.eventoId)
    return semana ? [{ ...f, titulo: nombreDe(t), grupo: `Semana ${semana}`, semana }] : []
  })).sort((a, b) => b.semana - a.semana || (a.inicio ?? '').localeCompare(b.inicio ?? ''))
  const [fecha] = ligas.flatMap((t) => t.liga.fechas.filter((f) => f.estado !== 'TERMINADA').map((f) => ({ ...f, tienda: t.liga.tienda })))
    .sort((a, b) => Number(b.estado === 'EN_CURSO') - Number(a.estado === 'EN_CURSO') || (a.inicio ?? '9').localeCompare(b.inicio ?? '9'))

  return (
    <VistaLiga porSemana titulo={entretienda.nombre} donde={enFila(entretienda.ligas.map((l) => l.tienda))}
      logo={<img src="/lairen.webp" alt="" className="h-16 w-16 md:h-26 md:w-26 object-contain" />} avance={null}
      tablas={[
        {
          nombre: 'General', reglas: [...reglasEnNumeros(), ['−1', 'De las fechas de cada semana, tu peor no cuenta.']],
          filas: filas.map((f) => ({
            posicion: f.posicion, id: f.jugador.id, nombre: f.jugador.nombre, fechas: f.eventosJugados, puntos: f.total,
            detalle: f.semanas.flatMap((s) => s.eventos.map((e) => puntosEn(e, `Sem. ${s.numero}, ${tiendaDe.get(e.eventoId) ?? ''}`))),
          })),
        },
        ...ligas.map((t) => ({ nombre: nombreDe(t), filas: renglonesDe(t), reglas: reglasEnNumeros(t.liga.reglas) })),
      ]}
      fechas={fechas}
      proxima={fecha ? {
        eventoId: fecha.id, titulo: `Semana ${semanaDe.get(fecha.id) ?? semanas.length + (provisoria ? 0 : 1)}`, rotulo: 'Próxima semana',
        inicio: fecha.inicio, donde: fecha.tienda, enCurso: fecha.estado === 'EN_CURSO',
      } : null} />
  )
}
