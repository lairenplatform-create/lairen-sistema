// Página pública de un evento que todavía no empezó: cuántos lugares quedan, quién va, la lista de
// espera y el botón "Anotarme" (con cuenta de jugador; si no, manda a entrar y vuelve acá). En children, los premios.

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAnotarme, useInscriptos, useMiCuenta, useMisInscripciones } from '../../api/consultas'
import type { Evento, JugadorRef, MiInscripcion } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { ErrorFormulario } from '../../paginas/cuenta/piezas'
import { cuantasCartas } from '../../torneo/evento'
import { BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Bajarme } from './Bajarme'

const JUGADORES_A_LA_VISTA = 8

export function Inscripcion({ evento, children }: { evento: Evento; children?: ReactNode }) {
  const inscriptos = useInscriptos(evento.id)
  const sesion = useSesion()
  const esJugador = sesion?.rol === 'JUGADOR'
  const mias = useMisInscripciones({ enabled: esJugador })
  const yo = useMiCuenta({ enabled: esJugador }).data?.jugadorId
  const { anotar } = useAnotarme(evento.id)
  const [todos, setTodos] = useState(false)

  if (inscriptos.isPending) return <Cargando texto="Cargando los anotados…" />
  if (inscriptos.isError) return <MensajeError error={inscriptos.error} reintentar={() => void inscriptos.refetch()} />
  const { cupo, abierta, espera } = inscriptos.data
  const mia = mias.data?.find((i) => i.evento.id === evento.id)
  const anotados = [...inscriptos.data.anotados].sort((a, b) => Number(b.id === yo) - Number(a.id === yo)) // yo primero
  const libres = cupo === null ? null : Math.max(cupo - anotados.length, 0)

  return (
    <section aria-label="Inscripción" className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,400px)] items-start gap-7 lg:gap-14">
      <div className="lg:order-2 flex flex-col gap-7 lg:gap-9">
        <div className="flex flex-col gap-4 p-4 md:p-7 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
          <div className="flex items-baseline justify-between gap-3 text-[15px]">
            <span><strong className="font-headline-md text-[34px] leading-none lining-nums">{anotados.length}</strong> {cupo === null ? 'anotados' : `de ${cupo} anotados`}</span>
            {libres !== null && (
              <span className="font-body-md text-body-md text-on-surface-variant">
                {libres === 1 ? 'Queda 1 lugar' : libres > 1 ? `Quedan ${libres} lugares` : espera.length ? `${espera.length} en espera` : 'Lleno'}
              </span>
            )}
          </div>
          {cupo !== null && (
            <span aria-hidden="true" className="block h-1.5 bg-surface-container-highest">
              <span className="block h-full bg-primary" style={{ width: `${Math.min(anotados.length / cupo, 1) * 100}%` }} />
            </span>
          )}
          {!abierta ? <p className="text-on-surface-variant">La inscripción está cerrada.</p>
            : !sesion ? <Link to="/entrar" state={{ volverA: `/eventos/${evento.id}` }} className={BOTON_PRINCIPAL}>Entrá para anotarte</Link>
              : !esJugador ? null : mia ? <Anotado evento={evento} mia={mia} /> : (
                <>
                  {libres === 0 && <p className="text-[15px] leading-[22px] text-on-surface-variant">Está lleno. Si te sumás a la espera y se libera un lugar, entrás solo y te llega un mail.</p>}
                  <button type="button" disabled={anotar.isPending || mias.isPending} onClick={() => anotar.mutate()} className={BOTON_PRINCIPAL}>
                    {libres === 0 ? 'Sumarme a la espera' : 'Anotarme'}
                  </button>
                </>
              )}
          <ErrorFormulario error={anotar.error} />
        </div>
        {children}
      </div>
      <div className="flex flex-col gap-5">
        <h2 className="font-headline-sm text-[26px] leading-8 font-semibold text-on-surface">Jugadores</h2>
        {anotados.length === 0 ? <p className="text-[15px] text-on-surface-variant">Todavía no se anotó nadie.</p>
          : <Lista nombre="Jugadores" jugadores={todos ? anotados : anotados.slice(0, JUGADORES_A_LA_VISTA)} yo={yo} />}
        {anotados.length > JUGADORES_A_LA_VISTA && (
          <button type="button" onClick={() => setTodos(!todos)} className={`${BOTON_SECUNDARIO} self-start`}>{todos ? 'Ver menos' : `Ver los ${anotados.length}`}</button>
        )}
        {espera.length > 0 && (
          <>
            <h3 className="font-headline-sm text-[22px] leading-7 font-semibold text-on-surface">En espera, por orden</h3>
            <Lista nombre="En espera, por orden" jugadores={espera} yo={yo} numerada />
          </>
        )}
      </div>
    </section>
  )
}

/** Ya estoy: el mazo si el evento lo pide (con lugar confirmado) y bajarme. */
function Anotado({ evento, mia }: { evento: Evento; mia: MiInscripcion }) {
  const conLugar = mia.lugarEspera === null
  const mazo = `/eventos/${evento.id}/mazo`
  return (
    <div className="flex flex-col gap-3.5">
      <h2 role="status" className="font-headline-sm text-[26px] leading-8 font-semibold text-primary">{conLugar ? 'Estás anotado' : `Estás ${mia.lugarEspera}.º en la espera`}</h2>
      {conLugar && evento.pideLista && (mia.deckList ? (
        <div className="flex items-center justify-between gap-4 px-3.5 py-1.5 bg-surface-container-lowest">
          <span className="text-[15px] leading-5">Mazo enviado<span className="block font-body-sm text-body-sm text-outline">{cuantasCartas(mia.deckList)}</span></span>
          <Link to={mazo} className="min-h-11 flex items-center font-body-md text-body-md text-primary underline hover:text-primary-fixed">Ver o cambiar</Link>
        </div>
      ) : (
        <>
          <p className="text-[15px] leading-[22px] text-on-surface-variant">Este evento pide mazo. Envialo antes de que arranque.</p>
          <Link to={mazo} className={BOTON_PRINCIPAL}>Enviar mazo</Link>
        </>
      ))}
      <Bajarme mia={mia} clase={BOTON_PELIGRO} />
    </div>
  )
}

function Lista({ nombre, jugadores, yo, numerada = false }: { nombre: string; jugadores: JugadorRef[]; yo: number | null | undefined; numerada?: boolean }) {
  const Etiqueta = numerada ? 'ol' : 'ul'
  return (
    <Etiqueta aria-label={nombre} className={numerada ? '' : 'grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-x-5'}>
      {jugadores.map((j, i) => (
        <li key={j.id} className="flex gap-3.5 py-2.5 border-t border-surface-container-highest text-[15px]">
          {numerada && <span className="w-6 text-outline">{i + 1}.º</span>}
          <Link to={`/jugadores/${j.id}`} className={`min-w-0 truncate hover:underline ${j.id === yo ? 'font-bold text-primary' : 'text-on-surface'}`}>{j.id === yo ? 'Vos' : j.nombre}</Link>
        </li>
      ))}
    </Etiqueta>
  )
}
