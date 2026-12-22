// Página pública de un evento que todavía no empezó: cuántos lugares quedan, quién va, la lista de
// espera y el botón "Anotarme" (con cuenta de jugador; si no, manda a entrar y vuelve acá). En children, los premios.

import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useAnotarme, useInscriptos, useMisInscripciones } from '../../api/consultas'
import type { Evento, JugadorRef } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { ErrorFormulario } from '../../paginas/cuenta/piezas'
import { MiDeckList } from './MiDeckList'
import { BOTON_PRINCIPAL } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'

export function Inscripcion({ evento, children }: { evento: Evento; children?: ReactNode }) {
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
    <section aria-label="Inscripción" className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,430px)] items-start gap-space-xl lg:gap-14">
      <div className="lg:order-2 flex flex-col gap-9">
        <div className="flex flex-col gap-4 p-5 md:p-7 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
          <div className="flex items-baseline justify-between gap-3 text-[15px]">
            <span><strong className="font-headline-md text-[34px] leading-none lining-nums">{anotados.length}</strong> {cupo === null ? 'anotados' : `de ${cupo} anotados`}</span>
            {libres !== null && <span className="font-body-md text-body-md text-on-surface-variant">{libres === 0 ? 'Cupo lleno' : libres === 1 ? 'Queda 1 lugar' : `Quedan ${libres} lugares`}</span>}
          </div>
          {cupo !== null && (
            <span aria-hidden="true" className="block h-1.5 bg-surface-container-highest">
              <span className="block h-full bg-primary" style={{ width: `${Math.min(anotados.length / cupo, 1) * 100}%` }} />
            </span>
          )}
          {!abierta ? <p className="text-on-surface-variant">La inscripción está cerrada.</p>
            : !sesion ? <Link to="/entrar" state={{ volverA: `/eventos/${evento.id}` }} className={BOTON_PRINCIPAL}>Entrá para anotarte</Link>
              : !esJugador ? null : mia ? (
                <>
                  <h2 role="status" className="font-headline-sm text-[26px] leading-8 font-semibold text-primary">
                    {mia.lugarEspera ? `Estás en la lista de espera (#${mia.lugarEspera})` : 'Estás anotado'}
                  </h2>
                  <button type="button" disabled={bajar.isPending} onClick={() => bajar.mutate()}
                    className="min-h-12 px-5 border border-error-container text-error hover:bg-error-container/20 font-label-md text-label-md uppercase disabled:opacity-50">
                    {mia.lugarEspera ? 'Salir de la espera' : 'Bajarme'}
                  </button>
                </>
              ) : (
                <>
                  {libres === 0 && <p className="text-[15px] leading-[22px] text-on-surface-variant">Está lleno. Si te sumás a la espera y se libera un lugar, entrás solo y te llega un mail.</p>}
                  <button type="button" disabled={anotar.isPending || mias.isPending} onClick={() => anotar.mutate()} className={BOTON_PRINCIPAL}>
                    {libres === 0 ? 'Sumarme a la espera' : 'Anotarme'}
                  </button>
                </>
              )}
          <ErrorFormulario error={anotar.error ?? bajar.error} />
        </div>
        {evento.pideLista && mia && <MiDeckList evento={evento} deckList={mia.deckList} />}
        {children}
      </div>
      <div className="flex flex-col gap-space-lg">
        <Lista titulo="Jugadores" vacio="Todavía no se anotó nadie." jugadores={anotados} />
        {espera.length > 0 && <Lista titulo="En espera, por orden" vacio="" jugadores={espera} numerada />}
      </div>
    </section>
  )
}

function Lista({ titulo, vacio, jugadores, numerada = false }: { titulo: string; vacio: string; jugadores: JugadorRef[]; numerada?: boolean }) {
  const Etiqueta = numerada ? 'ol' : 'ul'
  return (
    <div className="flex flex-col gap-3.5">
      <h2 className="font-headline-sm text-[26px] leading-8 font-semibold text-on-surface">{titulo}</h2>
      {jugadores.length === 0 ? <p className="text-[15px] text-on-surface-variant">{vacio}</p> : (
        <Etiqueta aria-label={titulo} className={numerada ? '' : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-5'}>
          {jugadores.map((j, i) => (
            <li key={j.id} className="flex gap-3.5 py-2.5 border-t border-surface-container-highest text-[15px]">
              {numerada && <span className="w-6 text-outline">{i + 1}</span>}
              <Link to={`/jugadores/${j.id}`} className="min-w-0 truncate text-on-surface hover:underline">{j.nombre}</Link>
            </li>
          ))}
        </Etiqueta>
      )}
    </div>
  )
}
