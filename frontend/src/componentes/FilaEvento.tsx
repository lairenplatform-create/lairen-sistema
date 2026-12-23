// Un evento en una lista: el día a la izquierda, nombre y lugar, y cuántos van (o que ya estoy anotado).

import { Link } from 'react-router'
import type { Evento, MiInscripcion } from '../api/tipos'
import { estaLleno, miEstado, textoAnotados, tipoDe } from '../torneo/evento'
import { filaClara } from '../ui/clases'
import { diaCorto, momentoArgentina } from '../ui/formato'
import { Icono } from '../ui/Icono'

/** "Vie 18 dic", en columna, a la izquierda de cada evento del panel. */
export function DiaEvento({ inicio, dia }: { inicio: string | null; dia: string | null }) {
  const m = inicio ? momentoArgentina(inicio) : null
  return (
    <span className="flex-none w-13 text-center font-body-sm text-body-sm leading-[17px] text-on-surface-variant datos">
      {m ? <>{m.semana}<span className="block font-headline-md text-[28px] leading-[30px] text-on-surface lining-nums">{m.numero}</span>{m.mes}</> : diaCorto(dia) || 'Sin día'}
    </span>
  )
}

export function FilaEvento({ evento: e, donde, mia }: { evento: Evento; donde?: string; mia?: MiInscripcion }) {
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  const lugares = !mia ? (estaLleno(e) ? `${e.cupo} de ${e.cupo}, con espera` : textoAnotados(e)) : mia.lugarEspera === null ? 'Lugar confirmado' : miEstado(mia)
  return (
    <Link to={`/eventos/${e.id}`} className={`flex items-center gap-4 md:gap-5.5 p-4 md:px-5 transition-colors ${filaClara(false)}`}>
      <span className="flex-none w-13 text-center font-body-sm text-body-sm leading-[17px] text-on-surface-variant datos">
        {m ? <>{m.semana}<span className="block font-headline-md text-[28px] leading-[30px] text-on-surface lining-nums">{m.numero}</span>{m.hora}</> : 'Sin día'}
      </span>
      <span className="flex-1 min-w-0 flex flex-col md:flex-row md:items-center gap-x-5 gap-y-0.5">
        <span className="flex-1 min-w-0">
          <span className="block font-headline-sm text-headline-sm text-on-surface">{e.nombre}</span>
          {donde && <span className="block font-body-sm text-body-sm text-on-surface-variant">{donde}</span>}
        </span>
        <span className="md:contents font-body-sm text-body-sm text-outline">
          <span className="md:w-36">
            <span className="md:block md:font-semibold md:text-primary-fixed">{tipoDe(e)}</span>
            {e.formato && <span><span className="md:hidden">, </span>{e.formato}</span>}
          </span>
          {lugares && <><span className="md:hidden">. </span><span className="md:w-40 md:text-on-surface-variant">{lugares}</span></>}
        </span>
      </span>
      <Icono nombre="chevron_right" className="hidden md:block text-outline" />
    </Link>
  )
}
