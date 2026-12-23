// Antes de publicar las llaves: quiénes entran al top, contra quién juega cada uno y quién no se queda.

import { useDrop, usePublicarLlaves, useTerminarEvento } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { entranAlCorte } from '../../torneo/top'
import { BOTON_PRINCIPAL, ENLACE, SUBTITULO } from '../../ui/clases'
import { Falla } from './piezas'

export function Corte({ datos, volver }: { datos: Rondas; volver: () => void }) {
  const { evento, jugadores, rondas } = datos
  const publicar = usePublicarLlaves(evento.id)
  const terminar = useTerminarEvento(evento.id)
  const drop = useDrop(evento.id)
  const ocupado = publicar.isPending || terminar.isPending || drop.isPending
  const { entran, llave, afuera } = entranAlCorte(jugadores, evento.topCut ?? 0)
  const directos = llave - entran.length
  const noJuegan = jugadores.filter((j) => j.dropEnRonda === rondas.length)
  const ultimo = entran.at(-1)
  const avisos = [
    entran.length < (evento.topCut ?? 0) && `Quedaron ${entran.length} jugadores, así que se juega un top ${entran.length}.`,
    ultimo && afuera?.puntos === ultimo.puntos
      && `${ultimo.nombre} y ${afuera.nombre} tienen los mismos puntos. Entra ${ultimo.nombre} porque jugó contra rivales más fuertes.`,
  ].filter(Boolean).join(' ')
  const cruces = entran.length === 2 ? 'Juegan la final.'
    : directos ? `El 1.º juega contra el que gane el cruce de abajo. ${directos === 1 ? 'El 1.º pasa' : `Los ${directos} primeros pasan`} directo a la ronda que sigue.`
      : `El 1.º juega contra el ${entran.length}.º, el 2.º contra el ${entran.length - 1}.º, y así.`

  return (
    <section aria-label="Corte final" className="max-w-[820px] flex flex-col gap-3.5">
      <h2 className={SUBTITULO}>Entran al top {entran.length}</h2>
      <p className="text-[15px] leading-[22px] text-on-surface-variant">
        {cruces} No hay tiempo de ronda: se juega hasta que uno gane. Si empatan, la partida vuelve a empezar de cero.
      </p>
      {avisos && <p role="status" className="px-4 py-3.5 bg-dorado-oscuro text-[15px] leading-[22px] text-primary-fixed">{avisos}</p>}
      <ol aria-label="Entran" className="border-b border-surface-container-highest">
        {entran.map((j, i) => (
          <li key={j.inscripcionId} className="flex items-center gap-3 min-h-13 py-1 border-t border-surface-container-highest">
            <span className="flex-none w-7.5 font-headline-sm text-[19px] font-semibold text-primary lining-nums">{i + 1}.º</span>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] leading-5 font-semibold truncate">{j.nombre}</span>
              <span className="block text-[13px] leading-[18px] text-on-surface-variant truncate">{i < directos ? 'Pasa directo' : `Contra ${entran[llave - 1 - i].nombre}`}</span>
            </span>
            <span className="text-sm text-on-surface-variant whitespace-nowrap">{j.puntos} puntos</span>
            <button type="button" aria-label={`${j.nombre} no juega`} disabled={ocupado || entran.length + (afuera ? 1 : 0) <= 2}
              onClick={() => drop.mutate({ inscripcionId: j.inscripcionId, drop: true })}
              className="min-h-11 text-sm text-error underline whitespace-nowrap disabled:opacity-50">No juega</button>
          </li>
        ))}
      </ol>
      {noJuegan.map((j) => (
        <p key={j.inscripcionId} className="flex flex-wrap items-center gap-x-4 text-[15px] text-on-surface-variant">
          {j.nombre} no juega el corte.
          <button type="button" disabled={ocupado} onClick={() => drop.mutate({ inscripcionId: j.inscripcionId, drop: false })} className={ENLACE}>Volver a sumar</button>
        </p>
      ))}
      <button type="button" disabled={ocupado} onClick={() => publicar.mutate(!!datos.borrador)} className={`${BOTON_PRINCIPAL} md:self-start`}>Publicar las llaves</button>
      <Falla error={publicar.error ?? terminar.error ?? drop.error} />
      <div className="flex flex-wrap gap-x-6">
        <button type="button" onClick={volver} className={ENLACE}>Volver a la última ronda</button>
        <button type="button" disabled={ocupado} onClick={() => terminar.mutate(true)} className={ENLACE}>Terminar sin corte</button>
      </div>
    </section>
  )
}
