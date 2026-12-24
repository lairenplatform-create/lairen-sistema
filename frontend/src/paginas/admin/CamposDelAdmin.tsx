// Lo que el admin suma al formulario de un evento: los jueces y los pases.

import { useState } from 'react'
import { useTemporadas } from '../../api/consultas'
import type { DestinoPase, JuezEvento, MiembroDeTienda, TipoEvento } from '../../api/tipos'
import { ENLACE } from '../../ui/clases'
import { CampoBusqueda } from '../../ui/filtros'
import { Campo, clase, Selector } from '../tienda/campos'
import { coincide } from '../../ui/formato'

const LEYENDA = 'pb-2 font-headline-sm text-[22px] leading-[1.2] font-semibold'
const TEXTO = 'text-sm leading-5 text-on-surface-variant'

// ------------------------------------------------------------------ jueces

interface JuezPosible { id: number; username: string; email: string | null; tiendas: string[] }

/** Los que ya son juez de alguna tienda (B15), una vez cada uno; primero los de la que organiza. */
function losJueces(equipos: MiembroDeTienda[], tiendaId: number | undefined, asignados: JuezEvento[]) {
  const todos = new Map<number, JuezPosible>()
  const suyos = (m: MiembroDeTienda) => (m.tiendaId === tiendaId ? 0 : 1)
  for (const m of equipos.filter((x) => x.rol === 'JUEZ').sort((a, b) => suyos(a) - suyos(b))) {
    const ya = todos.get(m.id)
    if (ya) ya.tiendas.push(m.tienda)
    else todos.set(m.id, { id: m.id, username: m.username, email: m.email, tiendas: [m.tienda] })
  }
  // uno ya asignado que dejó de ser juez de su tienda sigue en la lista, para poder sacarlo
  asignados.filter((j) => !todos.has(j.usuarioId)).forEach((j) => todos.set(j.usuarioId, { id: j.usuarioId, username: j.juez, email: null, tiendas: [] }))
  return [...todos.values()]
}

const mailsDe = (texto: string) => [...new Set(texto.toLowerCase().split(/[\s,;]+/).filter((x) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)))]

export function CampoJueces({ equipos, tiendaId, asignados, elegidos, cambiar }: {
  equipos: MiembroDeTienda[]; tiendaId?: number; asignados: JuezEvento[]; elegidos: number[]; cambiar: (ids: number[]) => void
}) {
  const [buscar, setBuscar] = useState('')
  const todos = losJueces(equipos, tiendaId, asignados)
  const mails = mailsDe(buscar)
  const lista = todos.filter((j) => (mails.length ? !!j.email && mails.includes(j.email.toLowerCase()) : coincide(buscar, j.username, j.email)))
  const faltan = lista.filter((j) => !elegidos.includes(j.id))
  const ajenos = mails.filter((m) => !todos.some((j) => j.email?.toLowerCase() === m))
  return (
    <fieldset className="min-w-0 flex flex-col gap-3">
      <legend className={LEYENDA}>Jueces (opcional)</legend>
      <p className={TEXTO}>Marcá todos los que necesites. A cada uno le llega un mail para aceptar. Si no marcás a nadie, arbitran los de la tienda.</p>
      <CampoBusqueda etiqueta="Buscar un juez o pegar emails" texto="Nombre, o uno o más emails" valor={buscar} cambiar={setBuscar} />
      {mails.length > 1 && faltan.length > 0 && (
        <button type="button" onClick={() => { cambiar([...elegidos, ...faltan.map((j) => j.id)]); if (!ajenos.length) setBuscar('') }} className={`${ENLACE} self-start`}>
          {faltan.length === 1 ? 'Marcar al que falta' : `Marcar a los ${faltan.length}`}
        </button>
      )}
      <div className="flex flex-col gap-1">
        {lista.map((j) => {
          const marcado = elegidos.includes(j.id)
          const asignado = asignados.find((x) => x.usuarioId === j.id)
          const sub = [j.tiendas.length ? `Juez de ${j.tiendas.join(' y ')}` : 'Ya no es juez de una tienda', marcado && asignado && (asignado.aceptado ? 'aceptó' : 'falta que acepte')]
          return (
            <label key={j.id} className={`flex items-center gap-3.5 min-h-15 px-3.5 py-2 cursor-pointer ${marcado ? 'bg-dorado-oscuro' : 'bg-surface-container-low'}`}>
              <input type="checkbox" checked={marcado} onChange={() => cambiar(marcado ? elegidos.filter((id) => id !== j.id) : [...elegidos, j.id])} className="flex-none w-5.5 h-5.5 accent-primary" />
              <span className="min-w-0">
                <span className="block text-[15px] leading-5 font-semibold [overflow-wrap:anywhere]">{j.username}</span>
                <span className={`block text-[13px] leading-[18px] ${marcado && asignado && !asignado.aceptado ? 'text-primary-fixed' : 'text-on-surface-variant'}`}>{sub.filter(Boolean).join(', ')}</span>
              </span>
            </label>
          )
        })}
      </div>
      {ajenos.length > 0 ? <p className="text-[15px] leading-[22px] text-on-surface-variant [overflow-wrap:anywhere]">{ajenos.join(', ')}: todavía no {ajenos.length === 1 ? 'es juez' : 'son jueces'} de ninguna tienda. Primero {ajenos.length === 1 ? 'tiene' : 'tienen'} que estar en el equipo de una.</p>
        : !lista.length && <p className="text-[15px] leading-[22px] text-on-surface-variant">No hay ningún juez con ese nombre.</p>}
      <strong role="status" className="text-sm font-semibold text-primary-fixed">{!elegidos.length ? 'Nadie elegido' : elegidos.length === 1 ? '1 juez elegido' : `${elegidos.length} jueces elegidos`}</strong>
    </fieldset>
  )
}

// ------------------------------------------------------------------ pases

// oxlint-disable-next-line react/only-export-components
export const cuantosPases = (n: number) => `${n} ${n === 1 ? 'pase' : 'pases'}`

// oxlint-disable-next-line react/only-export-components
export const NOMBRE_DESTINO: Record<DestinoPase, string> = { NACIONAL: 'Nacional', CONCLAVE: 'Cónclave', CLASIFICATORIO: 'Clasificatorio' }

/** Lo que dice el reglamento para cada tipo (lo mismo que TipoEvento y PaseService en el back). `cupos` null = según cuántos jueguen. */
const REGLAMENTO: Partial<Record<TipoEvento, { destino: DestinoPase; cupos: number | null }>> = {
  REGIONAL: { destino: 'NACIONAL', cupos: null },
  WINTER_CUP: { destino: 'NACIONAL', cupos: 4 },
  SUMMER_CUP: { destino: 'NACIONAL', cupos: 4 },
  NACIONAL: { destino: 'NACIONAL', cupos: 2 },
  CLASIFICATORIO: { destino: 'CONCLAVE', cupos: 1 },
  COPA: { destino: 'CLASIFICATORIO', cupos: 1 },
}
const segunJueguen = (n: number) => (n <= 8 ? 1 : n <= 16 ? 2 : n <= 50 ? 4 : n <= 100 ? 8 : 16)

// oxlint-disable-next-line react/only-export-components
export const destinoDe = (tipo: TipoEvento) => REGLAMENTO[tipo]?.destino ?? null

export interface PasesElegidos { destino: DestinoPase | null; extra: number; motivo: string }

function porReglamento(cupos: number | null, anotados: number) {
  if (cupos === null) {
    return `Según cuántos jueguen: hasta 8, 1 pase; de 9 a 16, 2; de 17 a 50, 4; de 51 a 100, 8; 101 o más, 16.${anotados ? ` Hoy hay ${anotados} anotados: ${cuantosPases(segunJueguen(anotados))}.` : ''}`
  }
  return ['Este tipo de torneo no da pases. Los que pongas acá son todos de más.', 'Solo el campeón: 1 pase.', 'Campeón y subcampeón: 2 pases.'][cupos]
    ?? `${cuantosPases(cupos)}, del 1.º al ${cupos}.º.`
}

export function CampoPases({ tipo, pases, anotados, cambiar }: { tipo: TipoEvento; pases: PasesElegidos; anotados: number; cambiar: (p: PasesElegidos) => void }) {
  const abierta = useTemporadas().data?.find((t) => t.abierta)?.anio
  const { destino, extra, motivo } = pases
  const regla = REGLAMENTO[tipo]
  const cupos = regla && regla.destino === destino ? regla.cupos : 0
  const total = cupos !== null ? cuantosPases(cupos + extra)
    : (anotados ? `${cuantosPases(segunJueguen(anotados) + extra)} hoy` : 'lo que diga la tabla') + (extra ? `, con ${cuantosPases(extra)} de más` : '')
  const adonde = destino === 'NACIONAL' ? `Nacional ${abierta ? abierta + (tipo === 'NACIONAL' ? 1 : 0) : ''}`.trim() : destino === 'CONCLAVE' ? 'Cónclave de Campeones' : 'Clasificatorio'
  return (
    <fieldset className="min-w-0 flex flex-col gap-3.5">
      <legend className={LEYENDA}>Pases</legend>
      <Campo etiqueta="Da pases a">{(id) => (
        <Selector id={id} valor={destino ?? ''} cambiar={(v) => cambiar({ ...pases, destino: (v || null) as DestinoPase | null })}>
          <option value="">No da pases</option><option value="NACIONAL">Nacional</option><option value="CONCLAVE">Cónclave de Campeones</option>
          {tipo === 'COPA' && <option value="CLASIFICATORIO">Clasificatorio, sin pagar</option>}
        </Selector>
      )}</Campo>
      {destino && (
        <div className="flex flex-col gap-3.5 p-4 bg-surface-container-low">
          <div className="flex flex-col gap-1"><span className="text-sm font-semibold">Por reglamento</span><p className={TEXTO}>{porReglamento(cupos, anotados)}</p></div>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Pases de más</span>
            <div role="group" aria-label="Pases de más" className="flex items-center gap-1">
              <button type="button" aria-label="Un pase menos" onClick={() => cambiar({ ...pases, extra: Math.max(0, extra - 1) })} className={PASO}>−</button>
              <output aria-live="polite" className="min-w-16 text-center font-headline-md text-3xl leading-none font-semibold text-primary lining-nums">{extra}</output>
              <button type="button" aria-label="Un pase más" onClick={() => cambiar({ ...pases, extra: Math.min(64, extra + 1) })} className={PASO}>+</button>
            </div>
          </div>
          <strong role="status" className="text-base leading-[22px] font-semibold text-primary-fixed">En total: {total} al {adonde}.</strong>
          {extra > 0 && (
            <Campo etiqueta="Por qué (opcional, lo ven los jugadores)">{(id) => (
              <input id={id} autoComplete="off" maxLength={150} placeholder="Ej.: la tienda consiguió más lugares" value={motivo} onChange={(e) => cambiar({ ...pases, motivo: e.target.value })} className={clase(false)} />
            )}</Campo>
          )}
          <p className={TEXTO}>Si al que le toca ya tiene ese pase, baja al siguiente que no lo tenga.</p>
        </div>
      )}
    </fieldset>
  )
}

const PASO = 'flex-none w-13 h-12 grid place-items-center bg-surface-container-high text-[22px] font-semibold hover:bg-surface-container-highest'
