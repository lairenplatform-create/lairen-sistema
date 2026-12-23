// Crear un evento de la tienda (/admin/tienda/eventos/nuevo) o cambiar uno que no empezó (/:eventoId/editar).
// Se puede guardar sin publicar: los jugadores no lo ven hasta que se abre la inscripción.

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useEventosDeMiTienda, useGuardarEvento, useListaEvento, useMisLigas, usePremiosMiTienda } from '../../api/consultas'
import type { InscripcionesTienda, Liga, Premio } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { errorPremios, hastaDe, leerDia, premiosDe, renglonDe, siguientePremio, type RenglonPremio } from '../../torneo/formulario'
import { ALERTA, BOTON_PRINCIPAL, ENLACE, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { entradaArgentina, momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { Volver } from '../../ui/Volver'
import { claseCampo } from '../admin/estilos'
import { Calendario } from './Calendario'
import { Falla } from './piezas'

/** Los formatos en que el mazo se arma en el momento: no hay lista que pedir. */
const ABIERTOS = ['Pre release', 'Sellado', 'Draft', 'Chaos draft', 'Qubo']
const LIGA = 'Liga'
const LISTA = '/admin/tienda/eventos'

export function EditarEvento() {
  const id = useIdParam('eventoId')
  return id === undefined ? <ConLigas /> : <Existente id={id} />
}

function Existente({ id }: { id: number }) {
  const lista = useListaEvento(id)
  const premios = usePremiosMiTienda(id)
  if (lista.isPending || premios.isPending) return <Cargando />
  if (lista.isError || premios.isError) return <MensajeError error={lista.error ?? premios.error} />
  return <ConLigas viejo={lista.data} premios={premios.data} />
}

function ConLigas(props: { viejo?: InscripcionesTienda; premios?: Premio[] }) {
  const ligas = useMisLigas()
  if (ligas.isPending) return <Cargando />
  return <Formulario {...props} ligas={ligas.data ?? []} />
}

const clase = (mal: boolean, extra = '') => claseCampo(`${mal ? '!border-error' : '!border-outline'} ${extra}`)

function Campo({ etiqueta, children }: { etiqueta: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return <div className="min-w-0 flex flex-col gap-2"><label htmlFor={id} className="text-sm font-semibold">{etiqueta}</label>{children(id)}</div>
}

function Selector({ id, valor, cambiar, disabled, etiqueta, children }: {
  id?: string; valor: string; cambiar: (v: string) => void; disabled?: boolean; etiqueta?: string; children: ReactNode
}) {
  return (
    <span className="relative block">
      <select id={id} aria-label={etiqueta} value={valor} disabled={disabled} onChange={(e) => cambiar(e.target.value)} className={clase(false, 'appearance-none pr-9')}>{children}</select>
      <Icono nombre="expand_more" className="absolute right-2.5 top-3 text-primary pointer-events-none" />
    </span>
  )
}

function Tilde({ marcado, cambiar, titulo, children }: { marcado: boolean; cambiar: () => void; titulo: string; children?: ReactNode }) {
  return (
    <label className="flex items-center gap-3 min-h-11 cursor-pointer">
      <input type="checkbox" checked={marcado} onChange={cambiar} className="flex-none w-5.5 h-5.5 accent-primary" />
      <span><span className="block text-[15px] leading-5">{titulo}</span>{children && <span className="block text-[13px] leading-[18px] text-on-surface-variant">{children}</span>}</span>
    </label>
  )
}

function Formulario({ viejo, premios = [], ligas }: { viejo?: InscripcionesTienda; premios?: Premio[]; ligas: Liga[] }) {
  const v = viejo?.evento
  useTitulo(v ? 'Editar evento' : 'Crear evento')
  const navegar = useNavigate()
  const guardar = useGuardarEvento()
  const tienda = useSesion()?.tienda?.nombre
  const eventos = useEventosDeMiTienda().data ?? []
  const [hoy] = useState(() => entradaArgentina(new Date().toISOString()).slice(0, 10))
  const deLiga = v && ligas.find((l) => l.fechas.some((x) => x.id === v.id))
  const conLugar = ligas.filter((l) => !l.cerrada && !(l.oficial && l.fechas.length >= 8))

  const [tipo, setTipo] = useState(deLiga ? LIGA : v?.formato && ABIERTOS.includes(v.formato) ? v.formato : 'Torneo')
  const [ligaId, setLigaId] = useState(String(conLugar[0]?.id ?? ''))
  const [nombre, setNombre] = useState(v?.nombre ?? '')
  const diaViejo = v?.inicio ? entradaArgentina(v.inicio).slice(0, 10) : ''
  const [textoDia, setTextoDia] = useState(diaViejo.split('-').reverse().join('/'))
  const [hora, setHora] = useState(v?.inicio ? entradaArgentina(v.inicio).slice(11) : '19:00')
  const [cupo, setCupo] = useState(String(v?.cupo ?? 16))
  const [partidas, setPartidas] = useState(String(v?.mejorDeSuizo ?? 1))
  const topViejo = String(v?.topCut ?? 0)
  const [corte, setCorte] = useState(['0', '4', '8', '16'].includes(topViejo) ? topViejo : 'otro')
  const [cuantos, setCuantos] = useState(corte === 'otro' ? topViejo : '')
  const [mazo, setMazo] = useState(v?.pideLista ?? true)
  const [verMazo, setVerMazo] = useState(v ? v.verMazo : true)
  const [hasta, setHasta] = useState(v?.listaHasta ? entradaArgentina(v.listaHasta) : '')
  const [renglones, setRenglones] = useState<RenglonPremio[]>(() => premios.filter((p) => !p.delJuez && p.desde !== null)
    .map((p) => renglonDe({ desde: p.desde!, hasta: p.hasta ?? p.desde!, descripcion: p.descripcion })))
  const [intento, setIntento] = useState(false)

  const dia = leerDia(textoDia, hoy)
  const abierto = ABIERTOS.includes(tipo)
  const pideLista = mazo && !abierto
  const topCut = corte === 'otro' ? Number(cuantos) : Number(corte)
  const anotados = viejo?.anotados.length ?? 0
  const ocupados = eventos.filter((e) => e.id !== v?.id).flatMap((e) => e.dia ?? [])

  const errorDia = !dia ? (textoDia.trim() ? 'Escribila así: 19/12/2026.' : 'Falta la fecha.') : dia < hoy && dia !== diaViejo ? 'Ese día ya pasó.' : ''
  const errorCupo = !Number.isInteger(Number(cupo)) || Number(cupo) < 4 ? 'Tienen que ser 4 o más.' : Number(cupo) < anotados ? `Ya hay ${anotados} anotados.` : ''
  const errorTop = corte === 'otro' && (!Number.isInteger(topCut) || topCut < 2) ? 'Escribí cuántos pasan, 2 o más.'
    : !errorCupo && topCut > Number(cupo) ? 'El corte no puede ser mayor que los lugares.' : ''
  const errorPr = errorPremios(renglones)
  const mal = intento && !!(errorDia || errorCupo || errorTop || errorPr)

  const liga = deLiga ?? conLugar.find((l) => l.id === Number(ligaId))
  const fechaN = `${liga?.nombre}, fecha ${(liga?.fechas.length ?? 0) + 1}`
  const nombreAuto = tipo + (dia ? ` del ${momentoArgentina(`${dia}T12:00:00-03:00`).dia.toLowerCase()}` : '')
  const nombreFinal = tipo === LIGA ? (deLiga ? v!.nombre : fechaN) : nombre.trim() || nombreAuto
  const inicio = `${dia}T${hora || '19:00'}`

  const enviar = (publicado: boolean) => {
    setIntento(true)
    if (errorDia || errorCupo || errorTop || errorPr) return
    const mejorDeSuizo = Number(partidas) as 1 | 3
    guardar.mutate({
      id: v?.id,
      liga: tipo === LIGA && !deLiga ? liga?.id : undefined,
      premios: premiosDe(renglones),
      datos: {
        nombre: nombreFinal, inicio, cupo: Number(cupo), topCut: topCut || null, mejorDeSuizo,
        // si no se tocó, queda como estaba: hay eventos viejos con el top distinto del suizo
        mejorDeTop: v && v.mejorDeSuizo === mejorDeSuizo ? v.mejorDeTop : mejorDeSuizo,
        formato: abierto ? tipo : 'Construido', pideLista, verMazo: pideLista && verMazo, listaHasta: (pideLista && hasta) || null, publicado,
      },
    }, {
      onSuccess: () => void navegar(LISTA, { state: { aviso: v && v.publicado === publicado ? 'Cambios guardados.'
        : publicado ? 'Publicado. Ya se pueden anotar.' : 'Guardado. Los jugadores todavía no lo ven.' } }),
    })
  }

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col gap-3.5"><Volver to={v && !v.publicado ? '../..' : '..'} /><h1 className={TITULO}>{v ? 'Editar evento' : 'Crear evento'}</h1></header>
      <div className="flex flex-wrap items-start gap-x-16 gap-y-8">
        <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); enviar(true) }} className="w-full max-w-[560px] flex flex-col gap-5 md:gap-6">
          <Campo etiqueta="Formato">{(id) => (
            <Selector id={id} valor={tipo} cambiar={setTipo} disabled={!!deLiga}>
              <option>Torneo</option>
              {(deLiga || conLugar.length > 0) && <option value={LIGA}>Fecha de liga</option>}
              {ABIERTOS.map((f) => <option key={f}>{f}</option>)}
            </Selector>
          )}</Campo>
          {tipo !== LIGA && (
            <Campo etiqueta="Nombre (opcional)">{(id) => <input id={id} autoComplete="off" maxLength={80} placeholder={nombreAuto} value={nombre} onChange={(e) => setNombre(e.target.value)} className={clase(false)} />}</Campo>
          )}
          {tipo === LIGA && !deLiga && conLugar.length > 1 && (
            <Campo etiqueta="Liga">{(id) => <Selector id={id} valor={ligaId} cambiar={setLigaId}>{conLugar.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</Selector>}</Campo>
          )}
          {tipo === LIGA && (
            <p className="text-[15px] leading-[22px] text-on-surface-variant">{deLiga ? `${v!.nombre}.` : `Va a ser la fecha ${liga!.fechas.length + 1} de la ${liga!.nombre}.`}</p>
          )}
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-[minmax(0,1fr)_132px] gap-3">
              <Calendario texto={textoDia} dia={dia} hoy={hoy} ocupados={ocupados} mal={intento && !!errorDia} cambiar={setTextoDia} />
              <Campo etiqueta="Hora">{(id) => <input id={id} type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={clase(false)} />}</Campo>
            </div>
            {intento && errorDia && <span role="alert" className={ALERTA}>{errorDia}</span>}
            {dia && ocupados.includes(dia) && <span role="status" className="text-[13px] leading-[18px] text-primary-fixed">Ya tenés un evento ese día.</span>}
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
                  <Campo etiqueta="Lista hasta (opcional)">{(id) => <input id={id} type="datetime-local" value={hasta} onChange={(e) => setHasta(e.target.value)} className={clase(false)} />}</Campo>
                </>
              )}
            </div>
          )}
          <Premios renglones={renglones} cambiar={setRenglones} error={intento ? errorPr : ''} />
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-6">
            <button type="submit" disabled={guardar.isPending} className={BOTON_PRINCIPAL}>{v?.publicado ? 'Guardar cambios' : v ? 'Guardar y abrir inscripción' : 'Publicar'}</button>
            {!v?.publicado && <button type="button" disabled={guardar.isPending} onClick={() => enviar(false)} className={ENLACE}>Guardar sin publicar</button>}
          </div>
          {mal && <span role="alert" className={ALERTA}>Revisá lo que está marcado en rojo.</span>}
          <Falla error={guardar.error} />
        </form>
        <aside aria-label="Así lo ven los jugadores" className="max-lg:hidden flex-1 max-w-[420px] flex flex-col gap-3">
          <span className="text-sm text-on-surface-variant">Así lo ven los jugadores</span>
          <div className="flex items-center gap-5 px-5.5 py-6 bg-[linear-gradient(120deg,#3d2e10,#1b1b20_75%)]">
            <Arco dia={dia} />
            <span className="min-w-0 flex flex-col gap-1 text-sm text-on-surface-variant">
              <strong className="font-headline-sm text-[26px] leading-[1.15] font-semibold text-on-surface break-words">{nombreFinal}</strong>
              <span>{[tienda, hora].filter(Boolean).join(', ')}</span>
              <span>{cupo || 0} lugares, {partidas === '1' ? 'a 1 partida' : 'al mejor de 3'}{topCut > 0 && `, top ${topCut}`}</span>
              {pideLista && <span className="text-primary-fixed">Pide mazo</span>}
            </span>
          </div>
        </aside>
      </div>
    </div>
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

function Premios({ renglones, cambiar, error }: { renglones: RenglonPremio[]; cambiar: (r: RenglonPremio[]) => void; error: string }) {
  const poner = (i: number, cambio: Partial<RenglonPremio>) => cambiar(renglones.map((r, j) => (j === i ? { ...r, ...cambio } : r)))
  // el rango de cada uno, aunque todavía no tenga texto
  const rangos = premiosDe(renglones.map((r, i) => ({ ...r, texto: String(i) })).filter((r) => hastaDe(r) > 0))
  return (
    <fieldset className="min-w-0 flex flex-col gap-2.5">
      <legend className="pb-2 font-headline-sm text-[22px] leading-[1.2] font-semibold">Premios (opcional)</legend>
      {renglones.map((r, i) => {
        const rango = rangos.find((x) => x.descripcion === String(i))
        return (
          <div key={i} className="flex items-start gap-2">
            <div className="flex-none w-28 flex flex-col gap-2">
              <Selector etiqueta="Para quién es" valor={r.para} cambiar={(para) => poner(i, { para })}>
                {['1', '2', '3', '4'].map((n) => <option key={n} value={n}>{n}.º</option>)}
                {['4', '8', '16', '32'].map((n) => <option key={n} value={`t${n}`}>Top {n}</option>)}
                <option value="otro">Otro top</option>
              </Selector>
              {r.para === 'otro' && <input type="number" inputMode="numeric" min={1} aria-label="Hasta qué puesto" placeholder="Puesto" value={r.hasta} onChange={(e) => poner(i, { hasta: e.target.value })} className={clase(!!error)} />}
            </div>
            <div className="flex-1 min-w-0 flex flex-col gap-1">
              <input autoComplete="off" maxLength={200} aria-label={`Premio ${i + 1}`} value={r.texto} onChange={(e) => poner(i, { texto: e.target.value })} className={clase(false)} />
              {rango && rango.desde < rango.hasta && <span className="text-[13px] leading-[18px] text-primary-fixed">Del {rango.desde}.º al {rango.hasta}.º</span>}
            </div>
            <button type="button" aria-label={`Sacar el premio ${i + 1}`} onClick={() => cambiar(renglones.filter((_, j) => j !== i))}
              className="flex-none w-11 h-12 -mr-3 grid place-items-center text-on-surface-variant hover:text-on-surface"><Icono nombre="close" /></button>
          </div>
        )
      })}
      {error && <span role="alert" className={ALERTA}>{error}</span>}
      <button type="button" onClick={() => cambiar([...renglones, siguientePremio(renglones)])} className={`${ENLACE} self-start`}>{renglones.length ? 'Agregar otro premio' : 'Agregar premios'}</button>
      {renglones.length > 0 && <p className="text-sm text-on-surface-variant">Cada jugador se lleva solo el mejor premio que le toca.</p>}
    </fieldset>
  )
}
