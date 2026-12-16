// Página pública de un evento que todavía no empezó: cuántos lugares quedan, quién va, la lista de
// espera y el botón "Anotarme" (con cuenta de jugador; si no, manda a entrar y vuelve acá).

import { Link } from 'react-router'
import { useAnotarme, useInscriptos, useMisInscripciones } from '../../api/consultas'
import type { Evento, JugadorRef } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { ErrorFormulario } from '../../paginas/cuenta/piezas'
import { MiDeckList } from './MiDeckList'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'

export function Inscripcion({ evento }: { evento: Evento }) {
  const inscriptos = useInscriptos(evento.id)
  const sesion = useSesion()
  const esJugador = sesion?.rol === 'JUGADOR'
  const mias = useMisInscripciones({ enabled: esJugador })
  const { anotar, bajar } = useAnotarme(evento.id)

  if (inscriptos.isPending) return <Cargando texto="Cargando los anotados…" />
  if (inscriptos.isError) return <MensajeError error={inscriptos.error} reintentar={() => void inscriptos.refetch()} />
  const { cupo, abierta, anotados, espera } = inscriptos.data
  const mia = mias.data?.find((i) => i.evento.id === evento.id)
  const libres = cupo === null ? null : Math.max(cupo - anotados.length, 0)

  return (
    <section aria-label="Inscripción" className="bg-surface-container-low p-space-md md:p-space-lg flex flex-col gap-space-md">
      <div className="flex flex-wrap items-center justify-between gap-space-md">
        <div className="flex flex-col">
          <h2 className="font-headline-sm text-headline-sm text-on-surface">Inscripción</h2>
          <span className="font-body-md text-body-md text-on-surface-variant">
            {anotados.length} de {cupo} lugares
            {libres === 0 ? ' · Cupo lleno: si te anotás quedás en espera' : ` · Quedan ${libres}`}
            {` · ${evento.topCut ? `Top ${evento.topCut}` : 'Sin top'}`}
          </span>
        </div>
        {!abierta ? (
          <span className="font-label-md text-label-md uppercase tracking-wider text-outline">Inscripción cerrada</span>
        ) : !sesion ? (
          <Link to="/entrar" state={{ volverA: `/eventos/${evento.id}` }}
            className="flex items-center gap-2 px-5 py-2.5 bg-secondary hover:bg-secondary-container text-on-secondary font-label-md text-label-md uppercase tracking-wider">
            <Icono nombre="how_to_reg" className="text-[18px]" /> Entrá para anotarte
          </Link>
        ) : !esJugador ? null : mia ? (
          <div className="flex flex-col items-end gap-1">
            <span role="status" className="flex items-center gap-2 font-body-md text-body-md text-on-surface">
              <Icono nombre={mia.lugarEspera ? 'hourglass_top' : 'check_circle'} className={mia.lugarEspera ? 'text-outline' : 'text-antigua-claro'} />
              {mia.lugarEspera ? `Estás en la lista de espera (#${mia.lugarEspera})` : 'Estás anotado'}
            </span>
            <button type="button" disabled={bajar.isPending} onClick={() => bajar.mutate()}
              className="font-body-sm text-body-sm text-error hover:underline disabled:opacity-50">
              {mia.lugarEspera ? 'Salir de la espera' : 'Bajarme'}
            </button>
          </div>
        ) : (
          <button type="button" disabled={anotar.isPending || mias.isPending} onClick={() => anotar.mutate()}
            className="flex items-center gap-2 px-5 py-2.5 bg-secondary hover:bg-secondary-container text-on-secondary font-label-md text-label-md uppercase tracking-wider disabled:opacity-50">
            <Icono nombre={anotar.isPending ? 'progress_activity' : 'how_to_reg'} className={`text-[18px] ${anotar.isPending ? 'animate-spin' : ''}`} />
            {libres === 0 ? 'Anotarme en la espera' : 'Anotarme'}
          </button>
        )}
      </div>
      <ErrorFormulario error={anotar.error ?? bajar.error} />
      {evento.pideLista && mia && <MiDeckList evento={evento} deckList={mia.deckList} />}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
        <Lista titulo="Van" vacio="Todavía no se anotó nadie." jugadores={anotados} />
        {espera.length > 0 && <Lista titulo="Lista de espera" vacio="" jugadores={espera} numerada />}
      </div>
    </section>
  )
}

function Lista({ titulo, vacio, jugadores, numerada = false }: { titulo: string; vacio: string; jugadores: JugadorRef[]; numerada?: boolean }) {
  const Etiqueta = numerada ? 'ol' : 'ul'
  return (
    <div className="flex flex-col gap-space-xs">
      <h3 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">{titulo}</h3>
      {jugadores.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">{vacio}</p>
      ) : (
        <Etiqueta aria-label={titulo} className="flex flex-col gap-1">
          {jugadores.map((j, i) => (
            <li key={j.id} className="flex items-center gap-2 font-body-md text-body-md">
              {numerada && <span className="text-outline w-6">{i + 1}.</span>}
              <Link to={`/jugadores/${j.id}`} className="text-on-surface hover:underline">{j.nombre}</Link>
            </li>
          ))}
        </Etiqueta>
      )}
    </div>
  )
}
