// Lo que se carga igual en cualquier evento, lo cree la tienda o el admin: cuándo es, los lugares, cómo se juega y los premios.

import { useState } from 'react'
import type { DatosEvento, EventoAdmin, Premio } from '../../api/tipos'
import { errorPremios, leerDia, premiosDe, renglonDe, type RenglonPremio } from '../../torneo/formulario'
import { ALERTA } from '../../ui/clases'
import { entradaArgentina, momentoArgentina } from '../../ui/formato'
import { Calendario } from './Calendario'
import { Campo, clase, Selector, Tilde } from './campos'

/** Los formatos en que el mazo se arma en el momento: no hay lista que pedir. */
// oxlint-disable-next-line react/only-export-components
export const ABIERTOS = ['Pre release', 'Sellado', 'Draft', 'Chaos draft', 'Qubo']

/** Lo escrito, sus errores y lo que se manda. `v` es el evento que se cambia; `alCrear`, con qué arranca uno nuevo. */
// oxlint-disable-next-line react/only-export-components
export function useCamposEvento({ v, premios, anotados, tipo, alCrear }: {
  v?: EventoAdmin; premios: Premio[]; anotados: number; tipo: string; alCrear: { hora: string; cupo: number; topCut: number }
}) {
  const [hoy] = useState(() => entradaArgentina(new Date().toISOString()).slice(0, 10))
  const diaViejo = v?.inicio ? entradaArgentina(v.inicio).slice(0, 10) : ''
  const [textoDia, setTextoDia] = useState(diaViejo.split('-').reverse().join('/'))
  const [hora, setHora] = useState(v?.inicio ? entradaArgentina(v.inicio).slice(11) : alCrear.hora)
  const [cupo, setCupo] = useState(String(v?.cupo ?? alCrear.cupo))
  const [partidas, setPartidas] = useState(String(v?.mejorDeSuizo ?? 1))
  const topViejo = String(v ? v.topCut ?? 0 : alCrear.topCut)
  const [corte, setCorte] = useState(['0', '4', '8', '16'].includes(topViejo) ? topViejo : 'otro')
  const [cuantos, setCuantos] = useState(corte === 'otro' ? topViejo : '')
  const [mazo, setMazo] = useState(v?.pideLista ?? true)
  const [verMazo, setVerMazo] = useState(v ? v.verMazo : true)
  const [diaListaViejo, horaListaVieja] = (v?.listaHasta ? entradaArgentina(v.listaHasta) : 'T').split('T')
  const [textoLista, setTextoLista] = useState(diaListaViejo.split('-').reverse().join('/'))
  const [horaLista, setHoraLista] = useState(horaListaVieja) // vacía, la del evento
  const [renglones, setRenglones] = useState<RenglonPremio[]>(() => premios.filter((p) => !p.delJuez && p.desde !== null)
    .map((p) => renglonDe({ desde: p.desde!, hasta: p.hasta ?? p.desde!, descripcion: p.descripcion })))
  const [intento, setIntento] = useState(false)

  const dia = leerDia(textoDia, hoy)
  const abierto = ABIERTOS.includes(tipo)
  const pideLista = mazo && !abierto
  const topCut = corte === 'otro' ? Number(cuantos) : Number(corte)

  const errorDia = !dia ? (textoDia.trim() ? 'Escribila así: 19/12/2026.' : 'Falta la fecha.') : dia < hoy && dia !== diaViejo ? 'Ese día ya pasó.' : ''
  const errorCupo = !Number.isInteger(Number(cupo)) || Number(cupo) < 4 ? 'Tienen que ser 4 o más.' : Number(cupo) < anotados ? `Ya hay ${anotados} anotados.` : ''
  const errorTop = corte === 'otro' && (!Number.isInteger(topCut) || topCut < 2) ? 'Escribí cuántos pasan, 2 o más.'
    : !errorCupo && topCut > Number(cupo) ? 'El corte no puede ser mayor que los lugares.' : ''
  const errorPr = errorPremios(renglones)
  const diaLista = leerDia(textoLista, hoy)
  const errorLista = pideLista && textoLista.trim() && !diaLista ? 'Escribila así: 19/12/2026.' : ''
  const conError = !!(errorLista || errorDia || errorCupo || errorTop || errorPr)

  const datos = (nombre: string, publicado: boolean): DatosEvento => {
    const mejorDeSuizo = Number(partidas) as 1 | 3
    return {
      nombre, inicio: `${dia}T${hora || alCrear.hora}`, cupo: Number(cupo), topCut: topCut || null, mejorDeSuizo,
      // si no se tocó, queda como estaba: hay eventos viejos con el top distinto del suizo
      mejorDeTop: v && v.mejorDeSuizo === mejorDeSuizo ? v.mejorDeTop : mejorDeSuizo,
      formato: abierto ? tipo : 'Construido', pideLista, verMazo: pideLista && verMazo, listaHasta: pideLista && diaLista ? `${diaLista}T${horaLista || hora || alCrear.hora}` : null, publicado,
    }
  }
  return {
    hoy, dia, abierto, pideLista, topCut, conError, intento, setIntento, datos, premios: premiosDe(renglones), errorDia, errorCupo, errorTop, errorPr,
    textoDia, setTextoDia, hora, setHora, cupo, setCupo, partidas, setPartidas, corte, setCorte, cuantos, setCuantos,
    mazo, setMazo, verMazo, setVerMazo, textoLista, setTextoLista, diaLista, horaLista, setHoraLista, errorLista, renglones, setRenglones,
  }
}

type Campos = ReturnType<typeof useCamposEvento>

export function CuandoYComo({ campos, ocupados, textoOcupado }: { campos: Campos; ocupados: string[]; textoOcupado: string }) {
  const { hoy, dia, abierto, intento, errorDia, errorCupo, errorTop, textoDia, setTextoDia, hora, setHora, cupo, setCupo, partidas, setPartidas,
    corte, setCorte, cuantos, setCuantos, mazo, setMazo, verMazo, setVerMazo, textoLista, setTextoLista, diaLista, horaLista, setHoraLista, errorLista } = campos
  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-[minmax(0,1fr)_144px] gap-3">
          <Calendario texto={textoDia} dia={dia} hoy={hoy} ocupados={ocupados} mal={intento && !!errorDia} cambiar={setTextoDia} />
          <Campo etiqueta="Hora">{(id) => <input id={id} type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={clase(false)} />}</Campo>
        </div>
        {intento && errorDia && <span role="alert" className={ALERTA}>{errorDia}</span>}
        {dia && ocupados.includes(dia) && <span role="status" className="text-[13px] leading-[18px] text-primary-fixed">{textoOcupado}</span>}
      </div>
      <Campo etiqueta="Lugares">{(id) => (
        <>
          <input id={id} type="number" inputMode="numeric" min={4} max={512} value={cupo} onChange={(e) => setCupo(e.target.value)} className={clase(intento && !!errorCupo)} />
          {intento && errorCupo && <span role="alert" className={ALERTA}>{errorCupo}</span>}
        </>
      )}</Campo>
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Cada ronda se juega">{(id) => <Selector id={id} valor={partidas} cambiar={setPartidas}><option value="1">A 1 partida</option><option value="3">Al mejor de 3</option></Selector>}</Campo>
          <Campo etiqueta="Corte final">{(id) => (
            <Selector id={id} valor={corte} cambiar={setCorte}>
              <option value="0">Sin corte</option><option value="4">Top 4</option><option value="8">Top 8</option><option value="16">Top 16</option><option value="otro">Personalizar</option>
            </Selector>
          )}</Campo>
        </div>
        {corte === 'otro' && (
          <Campo etiqueta="Cuántos pasan al corte">{(id) => <input id={id} type="number" inputMode="numeric" min={2} value={cuantos} onChange={(e) => setCuantos(e.target.value)} className={clase(intento && !!errorTop)} />}</Campo>
        )}
        {intento && errorTop && <span role="alert" className={ALERTA}>{errorTop}</span>}
      </div>
      {!abierto && (
        <div className="flex flex-col gap-3">
          <Tilde marcado={mazo} cambiar={() => setMazo(!mazo)} titulo="Pedir lista de mazo">Antes de cada ronda hay 5 minutos para ver el mazo del rival y sidear.</Tilde>
          {mazo && (
            <>
              <Tilde marcado={verMazo} cambiar={() => setVerMazo(!verMazo)} titulo="Dar esos 5 minutos" />
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-[minmax(0,1fr)_144px] gap-3">
                  <Calendario etiqueta="Lista hasta (opcional)" texto={textoLista} dia={diaLista} hoy={hoy} ocupados={[]} mal={intento && !!errorLista} cambiar={setTextoLista} />
                  <Campo etiqueta="Hasta qué hora">{(id) => <input id={id} type="time" value={horaLista || hora} onChange={(e) => setHoraLista(e.target.value)} className={clase(false)} />}</Campo>
                </div>
                {intento && errorLista && <span role="alert" className={ALERTA}>{errorLista}</span>}
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}

export function AsiLoVen({ campos, nombre, donde }: { campos: Campos; nombre: string; donde?: string }) {
  const { dia, hora, cupo, partidas, topCut, pideLista } = campos
  return (
    <aside aria-label="Así lo ven los jugadores" className="max-lg:hidden flex-1 max-w-[420px] flex flex-col gap-3">
      <span className="text-sm text-on-surface-variant">Así lo ven los jugadores</span>
      <div className="flex items-center gap-5 px-5.5 py-6 bg-[linear-gradient(120deg,#3d2e10,#1b1b20_75%)]">
        <Arco dia={dia} />
        <span className="min-w-0 flex flex-col gap-1 text-sm text-on-surface-variant">
          <strong className="font-headline-sm text-[26px] leading-[1.15] font-semibold text-on-surface break-words">{nombre}</strong>
          <span>{[donde, hora].filter(Boolean).join(', ')}</span>
          <span>{cupo || 0} lugares, {partidas === '1' ? 'a 1 partida' : 'al mejor de 3'}{topCut > 0 && `, top ${topCut}`}</span>
          {pideLista && <span className="text-primary-fixed">Pide mazo</span>}
        </span>
      </div>
    </aside>
  )
}

function Arco({ dia }: { dia: string }) {
  const m = dia ? momentoArgentina(`${dia}T12:00:00-03:00`) : { semana: 'Día', numero: '–', mes: '' }
  return (
    <span className="flex-none w-19 h-[98px] pt-3.5 rounded-t-full border-[1.5px] border-primary bg-[radial-gradient(90%_70%_at_50%_100%,#4a3813,#0e0e13)] text-center text-[13px] leading-[17px]">
      {m.semana}<span className="block font-headline-md text-[32px] leading-8 font-semibold text-on-surface lining-nums">{m.numero}</span>{m.mes}
    </span>
  )
}
