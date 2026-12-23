// El evento antes de empezar: cuántos van, empezarlo, y los anotados con quién vino y quién mandó el mazo.

import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useArmarLasMesas, useMarcarPresente, useSacarDeLista, useTodosPresentes } from '../../api/consultas'
import type { InscripcionesTienda, InscripcionTienda } from '../../api/tipos'
import { usePuede, useSesion } from '../../api/useSesion'
import { VerLista } from '../../componentes/evento/VerLista'
import { ESPECIALES } from '../../torneo/evento'
import { cuantasRondas } from '../../torneo/top'
import { ALERTA, AVISO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, ENLACE, SUBTITULO } from '../../ui/clases'
import { CabeceraEvento, Falla } from './piezas'

const ARCOS = 24
const enLista = (nombres: string[]) => nombres.join(', ').replace(/, ([^,]+)$/, ' y $1')

export function Antes({ datos }: { datos: InscripcionesTienda }) {
  const { evento, anotados, espera, presentes } = datos
  const [seguro, setSeguro] = useState(false)
  const [faltan, setFaltan] = useState(false)
  const minimo = evento.tipo === 'REPECHAJE' ? 2 : 4
  const armar = useArmarLasMesas(evento.id)
  const todos = useTodosPresentes(evento.id)
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso
  const delAdmin = ESPECIALES.includes(evento.tipo)
  const puedeEditar = usePuede('EVENTOS') && !delAdmin
  const cupo = evento.cupo ?? anotados.length
  const arcos = Math.min(cupo, ARCOS)
  const gratis = anotados.filter((i) => i.gratis).length
  const sinMazo = evento.pideLista ? anotados.filter((i) => i.presente && !i.deckList).length : 0
  const rondas = cuantasRondas(presentes)

  return (
    <div className="max-w-[820px] flex flex-col gap-6">
      <CabeceraEvento evento={evento} volver="..">
        <p className="text-[15px] leading-[22px] text-on-surface-variant">
          {[evento.formato, evento.mejorDeSuizo === 1 ? 'a 1 partida' : 'al mejor de 3', evento.topCut && `top ${evento.topCut}`].filter(Boolean).join(', ')}
        </p>
      </CabeceraEvento>
      <div className="flex flex-col gap-2.5">
        <span aria-hidden="true" className="flex flex-wrap gap-[3px]">
          {Array.from({ length: arcos }, (_, i) => (
            <span key={i} className={`w-3.5 h-5 rounded-t-full border ${i < Math.round((anotados.length * arcos) / cupo) ? 'bg-primary border-primary' : 'border-[#6b5526]'}`} />
          ))}
        </span>
        <span className="text-[15px] font-semibold">{anotados.length} de {cupo} anotados</span>
        {gratis > 0 && (
          <span className="text-sm text-primary-fixed">
            {gratis === 1 ? '1 se anota' : `${gratis} se anotan`} gratis{evento.tipo === 'CLASIFICATORIO' && ' por haber ganado una Copa'}.
          </span>
        )}
      </div>
      {!seguro && (
        <div className="flex flex-col md:flex-row gap-2">
          <button type="button" onClick={() => { setFaltan(presentes < minimo); setSeguro(presentes >= minimo) }} className={BOTON_PRINCIPAL}>Empezar el evento</button>
          {puedeEditar && <Link to="editar" className={BOTON_SECUNDARIO}>Editar</Link>}
        </div>
      )}
      {delAdmin && <p className="text-[15px] leading-[22px] text-on-surface-variant">{quienLoCreo(datos)}</p>}
      {faltan && presentes < minimo && <p role="alert" className={ALERTA}>Hacen falta {minimo} jugadores presentes para empezar.</p>}
      {seguro && (
        <section aria-label="Empezar" className="flex flex-col gap-3 p-4 md:p-5 bg-dorado-oscuro">
          <strong className="font-headline-sm text-[22px] leading-[1.2] font-semibold">¿Empezamos con {presentes} jugadores?</strong>
          <p className="text-[15px] leading-[22px] text-on-surface-variant">
            {[evento.tipo !== 'REPECHAJE' && `Son ${rondas} rondas.`, sinMazo && (sinMazo === 1 ? 'Falta 1 mazo.' : `Faltan ${sinMazo} mazos.`),
              presentes < anotados.length && 'Juegan solo los presentes.'].filter(Boolean).join(' ')}
          </p>
          <div className="flex flex-col md:flex-row gap-2">
            <button type="button" disabled={armar.isPending} onClick={() => armar.mutate(undefined)} className={BOTON_PRINCIPAL}>Armar las mesas</button>
            <button type="button" onClick={() => setSeguro(false)} className={BOTON_SECUNDARIO}>Todavía no</button>
          </div>
          <Falla error={armar.error} />
        </section>
      )}
      <section aria-label="Anotados" className="flex flex-col gap-3">
        <h2 className={SUBTITULO}>Anotados</h2>
        {aviso && <p role="status" className={AVISO}>{aviso}</p>}
        {anotados.length < cupo
          ? <Link to="sumar" className={`${BOTON_SECUNDARIO} md:self-start`}>Sumar a alguien</Link>
          : <p className="text-[15px] text-on-surface-variant">No quedan lugares.</p>}
        {presentes < anotados.length && (
          <button type="button" disabled={todos.isPending} onClick={() => todos.mutate(undefined)} className={`${ENLACE} self-start`}>Marcar a todos presentes</button>
        )}
        {anotados.length ? <Lista etiqueta="Anotados" datos={datos} inscripciones={anotados} />
          : <p className="text-[15px] text-on-surface-variant">Todavía no se anotó nadie.</p>}
      </section>
      {espera.length > 0 && (
        <section aria-label="En espera" className="flex flex-col gap-3">
          <h2 className={SUBTITULO}>En espera</h2>
          <Lista etiqueta="En espera" datos={datos} inscripciones={espera} />
        </section>
      )}
    </div>
  )
}

/** "Lo creó un admin. Vos manejás los anotados y las rondas. Arbitran hernan y marina. Falta que acepte rafael." */
function quienLoCreo({ evento, jueces }: InscripcionesTienda) {
  const [van, faltan] = [true, false].map((si) => jueces.filter((j) => j.aceptado === si).map((j) => j.juez))
  return [`Lo creó un admin${evento.direccion ? ` y se juega en ${evento.direccion}` : ''}.`, 'Vos manejás los anotados y las rondas.',
    van.length > 0 && `${van.length === 1 ? 'Arbitra' : 'Arbitran'} ${enLista(van)}.`,
    faltan.length > 0 && `Falta que ${faltan.length === 1 ? 'acepte' : 'acepten'} ${enLista(faltan)}.`].filter(Boolean).join(' ')
}

function Lista({ etiqueta, datos, inscripciones }: { etiqueta: string; datos: InscripcionesTienda; inscripciones: InscripcionTienda[] }) {
  const { id, pideLista } = datos.evento
  const presente = useMarcarPresente(id)
  const sacar = useSacarDeLista(id)
  const veLasListas = useSesion()?.rol !== 'TIENDA'
  return (
    <>
      <Falla error={presente.error ?? sacar.error} />
      <ul aria-label={etiqueta} className="border-b border-surface-container-highest">
        {inscripciones.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 min-h-13 py-1 border-t border-surface-container-highest text-sm">
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold break-words">{i.lugarEspera !== null && <span className="text-outline">{i.lugarEspera}.º </span>}{i.nombre}</span>
              {i.gratis && <span className="block text-[13px] leading-[18px] text-primary-fixed">Pase gratis, {i.gratis}</span>}
            </span>
            {pideLista && <span className={i.deckList ? 'text-outline' : 'text-primary-fixed'}>{i.deckList ? 'Mazo enviado' : 'Sin mazo'}</span>}
            {i.lugarEspera === null && (
              <label className="flex items-center gap-2 min-h-11 text-on-surface-variant">
                <input type="checkbox" checked={i.presente} disabled={presente.isPending} aria-label={`${i.nombre} presente`} className="w-5 h-5 accent-primary"
                  onChange={(e) => presente.mutate({ inscripcionId: i.id, presente: e.target.checked })} />
                <span className="max-sm:sr-only">Presente</span>
              </label>
            )}
            <button type="button" aria-label={`Quitar a ${i.nombre}`} disabled={sacar.isPending} onClick={() => sacar.mutate(i.id)}
              className="min-h-11 text-error hover:underline disabled:opacity-50">Quitar</button>
            {veLasListas && pideLista && i.deckList && <VerLista titulo={`Lista de ${i.nombre}`} lista={i.deckList} />}
          </li>
        ))}
      </ul>
    </>
  )
}
