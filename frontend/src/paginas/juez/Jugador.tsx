// Un jugador del evento, para el juez y el admin: sus sanciones y su mazo (…/eventos/:eventoId/jugadores/:inscripcionId).

import { useState } from 'react'
import { useListaEvento, useRondas, useSancion } from '../../api/consultas'
import type { Rondas, TipoSancion } from '../../api/tipos'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { cuantasCartas, esDelTop } from '../../torneo/evento'
import { ALERTA, AVISO, BOTON_PELIGRO, BOTON_SECUNDARIO, ENLACE, SUBTITULO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Volver } from '../../ui/Volver'
import { Campo, clase, Selector } from '../tienda/campos'
import { Falla } from '../tienda/piezas'

const TEXTO = 'text-[15px] leading-[22px] text-on-surface-variant'
interface Quien { id: number; jugadorId: number; nombre: string }

/** Contra quién juega ahora: null si no tiene mesa; sin rival, si está libre. */
function mesaDe({ rondas }: Rondas, { jugadorId }: Quien) {
  const ultima = rondas.at(-1)
  const m = ultima?.mesas.find((x) => x.a.id === jugadorId || x.b?.id === jugadorId)
  if (!ultima || !m) return null
  return { ronda: esDelTop(ultima) ? ultima.etiqueta : `Ronda ${ultima.etiqueta}`, numero: m.mesa, rival: (m.a.id === jugadorId ? m.b : m.a)?.nombre }
}

export function Jugador() {
  const eventoId = useIdParam('eventoId')
  const inscripcionId = useIdParam('inscripcionId')
  const lista = useListaEvento(eventoId)
  const rondas = useRondas(lista.data && !lista.data.abierta ? eventoId : undefined)
  const quien = lista.data?.anotados.find((i) => i.id === inscripcionId)
  useTitulo(quien?.nombre ?? 'Jugador')
  if (lista.isPending) return <Cargando />
  if (lista.isError) return <MensajeError error={lista.error} reintentar={() => void lista.refetch()} />
  if (!quien) return <Vacio titulo="No juega este evento" />
  const { evento, abierta } = lista.data
  if (!abierta && rondas.isPending) return <Cargando />
  if (!abierta && rondas.isError) return <MensajeError error={rondas.error} reintentar={() => void rondas.refetch()} />
  return (
    <div className="flex flex-col gap-7 md:gap-8">
      <header className="flex flex-col gap-1.5">
        <div className="pb-2"><Volver to="../.." /></div>
        <span className="text-[15px] leading-5 text-primary-fixed">{evento.nombre}</span>
        <h1 className={TITULO}>{quien.nombre}</h1>
        <p className={TEXTO}>{rondas.data ? comoEsta(rondas.data, quien) : 'Anotado'}</p>
      </header>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,560px)_minmax(0,520px)] gap-9 lg:gap-14 items-start">
        {rondas.data && <LasSanciones datos={rondas.data} quien={quien} />}
        <section aria-label="Mazo" className="flex flex-col gap-3">
          <h2 className={SUBTITULO}>Mazo</h2>
          {quien.deckList ? (
            <>
              <p className={TEXTO}>{cuantasCartas(quien.deckList)}</p>
              <pre className="px-4 py-4.5 bg-surface-container-lowest border border-surface-container-highest font-body-sm text-[15px] leading-6 whitespace-pre-wrap break-words">{quien.deckList}</pre>
            </>
          ) : <p className={TEXTO}>{evento.pideLista ? 'No mandó el mazo.' : 'Este evento no pide el mazo.'}</p>}
        </section>
      </div>
    </div>
  )
}

const descalificado = (datos: Rondas, { id }: Quien) => datos.sanciones.some((s) => s.inscripcionId === id && s.tipo === 'DESCALIFICACION')

function comoEsta(datos: Rondas, quien: Quien) {
  if (descalificado(datos, quien)) return 'No juega más este evento'
  if (datos.jugadores.find((j) => j.inscripcionId === quien.id)?.dropEnRonda != null) return 'Dejó el torneo'
  const mesa = mesaDe(datos, quien)
  return !mesa ? 'Anotado' : mesa.rival ? `${mesa.ronda}, mesa ${mesa.numero}, contra ${mesa.rival}` : `${mesa.ronda}, libre`
}

function LasSanciones({ datos, quien }: { datos: Rondas; quien: Quien }) {
  const sancion = useSancion(datos.evento.id)
  const [aviso, setAviso] = useState('')
  const suyas = datos.sanciones.filter((s) => s.inscripcionId === quien.id)
  const enJuego = datos.evento.estado === 'EN_CURSO'
  return (
    <div className="flex flex-col gap-7">
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      {suyas.length > 0 && (
        <section aria-label="Sanciones" className="flex flex-col gap-2.5">
          <h2 className={SUBTITULO}>Sanciones</h2>
          <ul>
            {suyas.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 py-2.5 border-t border-surface-container-highest text-[15px] leading-[21px]">
                <span className="min-w-0">
                  <strong className="block font-semibold text-primary-fixed">{s.texto}</strong>
                  <span className="block break-words">{s.motivo}</span>
                  {s.ronda !== null && <span className="block text-[13px] leading-[18px] text-outline">{nombreRonda(datos, s.ronda)}</span>}
                </span>
                {enJuego && (
                  <button type="button" disabled={sancion.isPending} aria-label={`Quitar la sanción: ${s.texto}`} className={`${ENLACE} flex-none`}
                    onClick={() => sancion.mutate({ sacar: s.id }, { onSuccess: () => setAviso(s.tipo === 'ADVERTENCIA' ? 'Sanción quitada.' : 'Sanción quitada. La mesa volvió a como estaba.') })}>Quitar</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Falla error={sancion.error} />
      {enJuego && datos.rondas.length > 0 && !descalificado(datos, quien) && (
        <Sancionar datos={datos} quien={quien} advertencias={suyas.filter((s) => s.tipo === 'ADVERTENCIA').length} ocupado={sancion.isPending}
          aplicar={(tipo, motivo, listo, texto) => sancion.mutate({ inscripcionId: quien.id, tipo, motivo }, { onSuccess: () => { setAviso(texto); listo() } })} />
      )}
    </div>
  )
}

function nombreRonda({ rondas }: Rondas, n: number) {
  const r = rondas.find((x) => x.ronda === n)
  return r && esDelTop(r) ? r.etiqueta : `Ronda ${n}`
}

function Sancionar({ datos, quien, advertencias, ocupado, aplicar }: {
  datos: Rondas; quien: Quien; advertencias: number; ocupado: boolean
  aplicar: (tipo: TipoSancion, motivo: string, listo: () => void, aviso: string) => void
}) {
  const [tipo, setTipo] = useState<TipoSancion>('ADVERTENCIA')
  const [motivo, setMotivo] = useState('')
  const [revisar, setRevisar] = useState(false)
  const [seguro, setSeguro] = useState(false)
  const mesa = mesaDe(datos, quien)
  const gana = mesa?.rival && `${mesa.rival} gana la mesa ${mesa.numero}`
  const { ayuda, boton, listo } = {
    ADVERTENCIA: {
      ayuda: advertencias ? `Ya tiene ${advertencias} ${advertencias === 1 ? 'advertencia' : 'advertencias'} en este evento.` : 'Queda anotada. No cambia el resultado.',
      boton: 'Guardar advertencia', listo: 'Advertencia guardada.',
    },
    PIERDE_PARTIDA: { ayuda: gana ? `${gana} de esta ronda.` : 'No tiene mesa con rival en esta ronda.', boton: 'Dar por perdida', listo: `Listo. ${gana}.` },
    DESCALIFICACION: { ayuda: `${quien.nombre} queda afuera del evento${gana ? ` y ${gana}` : ''}.`, boton: 'Descalificar', listo: `${quien.nombre} ya no juega este evento.` },
  }[tipo]
  const falta = !motivo.trim()
  const enviar = () => {
    setRevisar(true)
    if (falta) return setSeguro(false)
    if (tipo === 'DESCALIFICACION' && !seguro) return setSeguro(true)
    aplicar(tipo, motivo.trim(), () => { setTipo('ADVERTENCIA'); setMotivo(''); setRevisar(false); setSeguro(false) }, listo)
  }
  return (
    <form aria-label="Sancionar" noValidate onSubmit={(e) => { e.preventDefault(); enviar() }} className="flex flex-col gap-3.5 p-4 bg-surface-container-low">
      <h2 className="font-headline-sm text-2xl leading-[1.2] font-semibold">Sancionar</h2>
      <Campo etiqueta="Sanción">{(id) => (
        <Selector id={id} valor={tipo} cambiar={(v) => { setTipo(v as TipoSancion); setSeguro(false) }}>
          <option value="ADVERTENCIA">Advertencia</option>
          <option value="PIERDE_PARTIDA">Pierde la partida</option>
          <option value="DESCALIFICACION">Descalificación</option>
        </Selector>
      )}</Campo>
      <p className="text-sm leading-5 text-on-surface-variant">{ayuda}</p>
      <Campo etiqueta="Motivo">{(id) => (
        <>
          <textarea id={id} rows={2} maxLength={200} placeholder="Qué pasó" value={motivo} onChange={(e) => setMotivo(e.target.value)} className={clase(revisar && falta, '!h-auto py-3 resize-y')} />
          {revisar && falta && <span role="alert" className={ALERTA}>Escribí el motivo.</span>}
        </>
      )}</Campo>
      {seguro ? (
        <div role="group" aria-label="Confirmar" className="flex flex-col gap-3">
          <p className="text-[15px] leading-[22px]">¿Seguro? {quien.nombre} no juega más este evento.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={ocupado} className={`${BOTON_PELIGRO} flex-1 md:flex-none`}>Descalificar</button>
            <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} flex-1 md:flex-none`}>Cancelar</button>
          </div>
        </div>
      ) : <button type="submit" disabled={ocupado || (tipo === 'PIERDE_PARTIDA' && !gana)} className={`${BOTON_SECUNDARIO} md:self-start`}>{boton}</button>}
      <p className="text-sm leading-5 text-on-surface-variant">La ven los jueces, la tienda de este evento, el admin y {quien.nombre}.</p>
    </form>
  )
}
