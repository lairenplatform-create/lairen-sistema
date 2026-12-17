// B16: la tabla pública de una liga: reglas, una columna por fecha (las descartadas tachadas), ajustes y total.

import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useTablaLiga } from '../api/consultas'
import type { TablaLiga } from '../api/tipos'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { textoReglas, tipoLiga } from '../torneo/liga'
import { Cargando, MensajeError, Vacio } from '../ui/Estados'
import { NoEncontrada } from './Errores'

export function Liga() {
  const id = useIdParam('ligaId')
  const tabla = useTablaLiga(id)
  useTitulo(tabla.data?.liga.nombre ?? 'Liga')

  if (id === undefined || (tabla.error instanceof ApiError && tabla.error.status === 404)) return <NoEncontrada />
  if (tabla.isPending) return <Cargando texto="Cargando la liga…" />
  if (tabla.isError) return <MensajeError error={tabla.error} reintentar={() => void tabla.refetch()} />
  const { liga } = tabla.data

  return (
    <section className="contenedor py-space-lg flex flex-col gap-space-lg">
      <div>
        <Link to={`/tiendas/${liga.tiendaId}`} className="font-label-sm text-label-sm uppercase tracking-widest text-outline hover:text-on-surface">
          Liga de {liga.tienda}
        </Link>
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">{liga.nombre}</h1>
        <p className="font-label-sm text-label-sm uppercase tracking-widest text-secondary">{tipoLiga(liga)}{liga.cerrada && ' · Cerrada'}</p>
        <ul aria-label="Reglas" className="mt-space-xs flex flex-col gap-1 font-body-sm text-body-sm text-on-surface-variant">
          {textoReglas(liga.reglas).map((r) => <li key={r} className="flex gap-1.5"><span className="text-outline-variant">◆</span>{r}</li>)}
        </ul>
      </div>
      {liga.cerrada
        ? <TablaFinal tabla={tabla.data} />
        : tabla.data.filas.length === 0
        ? <Vacio titulo="Todavía no hay resultados">Cuando termine la primera fecha, la tabla aparece acá.</Vacio>
        : <TablaDeLiga tabla={tabla.data} />}
      {tabla.data.ajustes.length > 0 && (
        <div className="flex flex-col gap-space-xs">
          <h2 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Ajustes</h2>
          <ul aria-label="Ajustes" className="flex flex-col divide-y divide-surface-container font-body-md text-body-md">
            {tabla.data.ajustes.map((a) => (
              <li key={a.id} className="py-1.5 text-on-surface">
                <span className={a.puntos > 0 ? 'text-secondary' : 'text-error'}>{a.puntos > 0 ? '+' : ''}{a.puntos}</span> {a.jugador}
                <span className="text-outline"> · {a.motivo}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  )
}

/** B18: la tabla final guardada al cerrar la liga, con los que clasificaron. */
function TablaFinal({ tabla }: { tabla: TablaLiga }) {
  return (
    <table aria-label="Tabla final" className="w-full font-body-md text-body-md text-on-surface">
      <thead className="font-label-sm text-label-sm uppercase text-outline">
        <tr className="text-left">
          <th className="py-2 pr-2">#</th><th className="py-2 pr-2">Jugador</th>
          <th className="py-2 px-2 text-right">Fechas</th><th className="py-2 pl-2 text-right">Total</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-surface-container datos">
        {tabla.finales.map((f) => (
          <tr key={`${f.posicion}-${f.nombre}`}>
            <td className="py-2 pr-2 text-outline">{f.posicion}</td>
            <td className="py-2 pr-2">
              {f.jugadorId ? <Link to={`/jugadores/${f.jugadorId}`} className="hover:underline">{f.nombre}</Link> : f.nombre}
              {f.clasificado && <span className="ml-2 px-2 py-0.5 bg-secondary text-on-secondary font-label-sm text-label-sm uppercase">Clasificado</span>}
            </td>
            <td className="py-2 px-2 text-right">{f.fechasJugadas}</td>
            <td className="py-2 pl-2 text-right font-title-md text-title-md">{f.total}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function TablaDeLiga({ tabla }: { tabla: TablaLiga }) {
  const jugadas = tabla.liga.fechas.filter((f) => f.estado === 'TERMINADA')
  const ajuste = (jugadorId: number) => tabla.ajustes.filter((a) => a.jugadorId === jugadorId).reduce((s, a) => s + a.puntos, 0)
  return (
    <div className="overflow-x-auto">
      <table aria-label="Tabla de la liga" className="w-full font-body-md text-body-md text-on-surface">
        <thead className="font-label-sm text-label-sm uppercase text-outline">
          <tr className="text-left">
            <th className="py-2 pr-2">#</th>
            <th className="py-2 pr-2">Jugador</th>
            {jugadas.map((f, i) => <th key={f.id} className="py-2 px-2 text-right" title={f.nombre}>F{i + 1}</th>)}
            {tabla.ajustes.length > 0 && <th className="py-2 px-2 text-right">Ajuste</th>}
            <th className="py-2 pl-2 text-right">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-container datos">
          {tabla.filas.map((f) => (
            <tr key={f.jugadorId}>
              <td className="py-2 pr-2 text-outline">{f.posicion}</td>
              <td className="py-2 pr-2"><Link to={`/jugadores/${f.jugadorId}`} className="hover:underline">{f.nombre}</Link></td>
              {f.eventos.map((e) => (
                <td key={e.eventoId} className={`py-2 px-2 text-right ${e.descartada ? 'line-through text-outline' : ''}`}>
                  {e.puntos ?? '—'}
                </td>
              ))}
              {tabla.ajustes.length > 0 && <td className="py-2 px-2 text-right">{ajuste(f.jugadorId) || ''}</td>}
              <td className="py-2 pl-2 text-right font-title-md text-title-md">{f.total}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
