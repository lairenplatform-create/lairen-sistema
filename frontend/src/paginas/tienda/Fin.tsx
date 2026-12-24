// El evento terminado: quién ganó, los pases que da, las llaves y las posiciones finales con sus premios.

import { useState } from 'react'
import { useConfirmarPasesDeEvento, useEvento, useMisLigas, usePasesDeEvento } from '../../api/consultas'
import type { PasesEvento, Rondas } from '../../api/tipos'
import { usePuede, useSesion } from '../../api/useSesion'
import { esDelTop, textoRecord, TIPOS_EVENTO } from '../../torneo/evento'
import { AVISO, BOTON_PRINCIPAL, SUBTITULO } from '../../ui/clases'
import { CampoBusqueda } from '../../ui/filtros'
import { coincide } from '../../ui/formato'
import { Cuadro } from './Cuadro'
import { Corona, Falla } from './piezas'

export function Fin({ datos }: { datos: Rondas }) {
  const { evento, jugadores } = datos
  const premios = useEvento(evento.id).data?.standing ?? []
  const maneja = usePuede('EVENTOS')
  const ganador = jugadores[0]
  const [buscar, setBuscar] = useState('')
  return (
    <div className="max-w-[820px] flex flex-col gap-7">
      <section aria-label="Ganó" className="flex flex-col gap-1.5 px-4 py-5 md:px-8 md:py-7 bg-[linear-gradient(120deg,#3d2e10,#1b1b20_70%)]">
        <span className="text-sm text-on-surface-variant">Ganó</span>
        <strong className="flex items-center gap-3 font-headline-lg text-[40px] md:text-[56px] leading-[1.1] font-semibold text-primary">
          <Corona className="text-[32px]" /><span className="min-w-0 break-words">{ganador?.nombre}</span>
        </strong>
        <SumaALaLiga eventoId={evento.id} />
      </section>
      {maneja && evento.pasesDestino && <LosPases eventoId={evento.id} />}
      {datos.rondas.some(esDelTop) && (
        <section aria-label="Corte final" className="flex flex-col gap-3.5">
          <h2 className={SUBTITULO}>Corte final</h2>
          <Cuadro datos={datos} />
        </section>
      )}
      <section aria-label="Posiciones finales" className="flex flex-col gap-3.5">
        <h2 className={SUBTITULO}>Posiciones finales</h2>
        <CampoBusqueda etiqueta="Buscar jugador" texto="Jugador" valor={buscar} cambiar={setBuscar} />
        <ol className="border-b border-surface-container-highest">
          {jugadores.map((j, i) => coincide(buscar, j.nombre) && (
            <li key={j.inscripcionId} className="flex items-center gap-2 min-h-13 py-1 border-t border-surface-container-highest">
              <span className="flex-none w-9 text-[15px] text-outline">{j.posicion}.º</span>
              <span className="flex-1 min-w-0">
                <span className={`flex items-center gap-1.5 text-[15px] font-semibold ${i ? '' : 'text-primary'}`}><span className="min-w-0 truncate">{j.nombre}</span>{!i && <Corona />}</span>
                {premios.find((f) => f.jugador.id === j.jugadorId)?.premios.map((p, n) => <span key={n} className="block text-[13px] leading-[18px] text-primary-fixed">{p}</span>)}
              </span>
              <span className="text-[13px] text-outline datos">{textoRecord(j)}</span>
              <strong className="w-11 text-right text-[15px] datos">{j.puntos}</strong>
            </li>
          ))}
        </ol>
      </section>
    </div>
  )
}

function SumaALaLiga({ eventoId }: { eventoId: number }) {
  const liga = useMisLigas({ enabled: useSesion()?.rol === 'TIENDA' }).data?.find((l) => l.fechas.some((f) => f.id === eventoId))
  return liga ? <span className="text-[15px] leading-[22px] text-on-surface-variant">Los puntos ya se sumaron a la {liga.nombre}.</span> : null
}

const enLista = (nombres: string[]) => nombres.join(', ').replace(/, ([^,]+)$/, ' y $1')

/** Qué se reparte, cómo y qué pasa al confirmarlo. */
function textos({ tipo, destino, cupos, jugaron, temporada }: PasesEvento) {
  if (destino === 'CLASIFICATORIO' && cupos === 1) {
    return ['Pase gratis al Clasificatorio', 'El campeón se anota gratis en un Clasificatorio.', 'Pase confirmado. Se anota gratis en el Clasificatorio que elija y le avisamos por mail.']
  }
  const listo = 'Pases confirmados. Ya aparecen en Clasificados y les avisamos por mail.'
  if (destino === 'CONCLAVE' && cupos === 1) return ['Pase al Cónclave', 'El campeón va al Cónclave de Campeones.', listo]
  const da = `da ${cupos} ${cupos === 1 ? 'pase' : 'pases'}.`
  const adonde = { NACIONAL: `Nacional ${temporada}`, CONCLAVE: 'Cónclave', CLASIFICATORIO: 'Clasificatorio' }[destino]
  const articulo = ['COPA', 'WINTER_CUP', 'SUMMER_CUP'].includes(tipo) ? 'La' : 'El'
  return [`Pases al ${adonde}`, tipo === 'REGIONAL' ? `Con ${jugaron} jugadores, el Regional ${da}` : `${articulo} ${TIPOS_EVENTO[tipo]} ${da}`, listo]
}

function LosPases({ eventoId }: { eventoId: number }) {
  const { data: pases } = usePasesDeEvento(eventoId)
  const confirmar = useConfirmarPasesDeEvento(eventoId)
  if (!pases) return null
  const [titulo, como, listo] = textos(pases)
  const uno = pases.propuestos.length === 1
  return (
    <section aria-label={titulo} className="flex flex-col gap-3.5">
      <h2 className={SUBTITULO}>{titulo}</h2>
      <p className="text-[15px] leading-[22px] text-on-surface-variant">{como}</p>
      <ol className="border-b border-surface-container-highest">
        {pases.propuestos.map((p) => (
          <li key={p.jugadorId} className="flex items-center gap-2 min-h-10 border-t border-surface-container-highest text-[15px]">
            <span className="flex-none w-9 font-headline-sm text-[19px] font-semibold text-primary lining-nums">{p.posicion}.º</span><strong className="font-semibold">{p.nombre}</strong>
          </li>
        ))}
      </ol>
      {pases.yaTenian.length > 0 && (
        <p className="text-[15px] leading-[22px] text-on-surface-variant">{enLista(pases.yaTenian)} ya {pases.yaTenian.length === 1 ? 'tenía' : 'tenían'} pase, así que fue al siguiente.</p>
      )}
      {pases.confirmados ? <p role="status" className={AVISO}>{listo}</p>
        : <button type="button" disabled={confirmar.isPending || !pases.propuestos.length} onClick={() => confirmar.mutate()} className={`${BOTON_PRINCIPAL} md:self-start`}>Confirmar {uno ? 'pase' : 'pases'}</button>}
      <Falla error={confirmar.error} />
    </section>
  )
}
