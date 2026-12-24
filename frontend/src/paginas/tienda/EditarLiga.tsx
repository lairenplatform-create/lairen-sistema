// Crear una liga (/admin/tienda/ligas/nueva) o cambiarla (/:ligaId/editar). Sale con todas sus fechas; empezada, ya no
// cambian los puntos ni los días.

import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useBorrarLiga, useGuardarLiga, useMisLigas, useTemporadas } from '../../api/consultas'
import type { CadaCuanto, Liga } from '../../api/tipos'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { errorPremios, leerDia, premiosDe, renglonDe, type RenglonPremio } from '../../torneo/formulario'
import { comoSuma, diasDeLiga } from '../../torneo/liga'
import { ALERTA, BOTON_PRINCIPAL, ENLACE, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { entradaArgentina, momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { Volver } from '../../ui/Volver'
import { Calendario } from './Calendario'
import { Campo, clase, Premios, Selector, Tilde } from './campos'
import { Falla, PreguntarAntes } from './piezas'

const FORMATOS = ['Construido', 'Sellado', 'Draft', 'Chaos draft', 'Qubo']
const LEYENDA = 'pb-2.5 font-headline-sm text-[22px] leading-[1.2] font-semibold'

export function EditarLiga() {
  const id = useIdParam('ligaId')
  const ligas = useMisLigas()
  if (ligas.isPending) return <Cargando />
  const vieja = ligas.data?.find((l) => l.id === id)
  if (ligas.isError || (id !== undefined && !vieja)) return <MensajeError error={ligas.error} />
  return <Formulario key={id} v={vieja} otras={ligas.data.filter((l) => l !== vieja && !l.cerrada)} />
}

const entero = (t: string, min: number, max: number) => t.trim() !== '' && Number.isInteger(Number(t)) && Number(t) >= min && Number(t) <= max
const diaDe = (inicio: string | null) => (inicio ? entradaArgentina(inicio).slice(0, 10) : '')
/** Una regla en 0 no se usa: el campo queda null (sin tildar). */
const regla = (n?: number) => (n ? String(n) : null)

function Formulario({ v, otras }: { v?: Liga; otras: Liga[] }) {
  useTitulo(v ? 'Editar liga' : 'Crear liga')
  const navegar = useNavigate()
  const guardar = useGuardarLiga()
  const anio = useTemporadas().data?.find((t) => t.abierta)?.anio
  const [hoy] = useState(() => entradaArgentina(new Date().toISOString()).slice(0, 10))
  const empezo = !!v?.arrancada

  const [oficial, setOficial] = useState(v?.oficial ?? false)
  const [pase, setPase] = useState(v?.paseNacional ?? false)
  const [nombre, setNombre] = useState(v?.nombre ?? '')
  const [descripcion, setDescripcion] = useState(v?.descripcion ?? '')
  const [formato, setFormato] = useState(v?.formato ?? 'Construido')
  const primera = v?.fechas[0]?.inicio ?? null
  const inicial = { dia: diaDe(primera), hora: primera ? entradaArgentina(primera).slice(11) : '19:00', cada: v?.cada ?? 'SEMANA' as CadaCuanto, cantidad: String(v?.fechas.length || 8) }
  const [textoDia, setTextoDia] = useState(inicial.dia.split('-').reverse().join('/'))
  const [hora, setHora] = useState(inicial.hora)
  const [cada, setCada] = useState<CadaCuanto>(inicial.cada)
  const [cantidad, setCantidad] = useState(inicial.cantidad)
  const [cupo, setCupo] = useState(String(v?.cupo ?? 16))
  const [partidas, setPartidas] = useState(String(v?.mejorDe ?? 1))
  const [mazo, setMazo] = useState(v?.pideLista ?? false)
  const [ganar, setGanar] = useState(String(v?.reglas.victoria ?? 3))
  const [empatar, setEmpatar] = useState(String(v?.reglas.empate ?? 1))
  const [perder, setPerder] = useState(String(v?.reglas.derrota ?? 0))
  const [descartes, setDescartes] = useState(regla(v?.reglas.descartes))
  const [asistencia, setAsistencia] = useState(regla(v?.reglas.asistencia))
  const [extra, setExtra] = useState(regla(v?.reglas.extraGanador))
  const [propias, setPropias] = useState(v?.propias ?? [])
  const [renglones, setRenglones] = useState<RenglonPremio[]>(() => v ? v.premios.map(renglonDe) : ['1', '2', '3'].map((para) => ({ para, hasta: '', texto: '' })))
  const [intento, setIntento] = useState(false)

  const dia = leerDia(textoDia, hoy)
  const cuantas = oficial ? '8' : cantidad
  const frecuencia: CadaCuanto = oficial ? 'SEMANA' : cada
  // sin tocar los días, quedan los que tiene (puede haber corrido alguno)
  const cambianDias = !empezo && (!v || dia !== inicial.dia || hora !== inicial.hora || frecuencia !== inicial.cada || cuantas !== inicial.cantidad)
  const dias = !cambianDias ? v!.fechas.map((f) => diaDe(f.inicio)).filter(Boolean) : dia && entero(cuantas, 2, 52) ? diasDeLiga(dia, frecuencia, Number(cuantas)) : []
  const ocupados = otras.flatMap((l) => l.fechas.filter((f) => f.estado === 'PROXIMA').map((f) => diaDe(f.inicio)))
  const chocan = dias.filter((d) => ocupados.includes(d)).length
  const otroTipo = !v || v.oficial !== oficial || v.paseNacional !== pase
  const pide = (oficial || pase) && (otroTipo || v?.estado === 'RECHAZADO')

  const reglas = [descartes, asistencia, extra]
  const errores = {
    nombre: nombre.trim() ? '' : 'Poné el nombre de la liga.',
    dia: !cambianDias ? '' : !dia ? (textoDia.trim() ? 'Escribila así: 19/12/2026.' : 'Falta la fecha.') : dia < hoy ? 'Ese día ya pasó.' : '',
    cantidad: !cambianDias || entero(cuantas, 2, 52) ? '' : 'Tienen que ser entre 2 y 52 fechas.',
    cupo: entero(cupo, 4, 512) ? '' : 'Tienen que ser 4 lugares o más.',
    puntos: empezo ? '' : ![ganar, empatar, perder].every((n) => entero(n, 0, 99)) ? 'Escribí los tres números.'
      : !(Number(ganar) > Number(empatar) && Number(empatar) >= Number(perder)) ? 'Ganar tiene que dar más que empatar, y empatar no menos que perder.' : '',
    regla: empezo ? '' : reglas.some((n) => n?.trim() === '') ? 'Escribí el número de cada regla marcada.'
      : descartes !== null && !entero(descartes, 1, Math.max(1, (Number(cuantas) || 2) - 1)) ? 'No se pueden sacar todas las fechas.'
        : [asistencia, extra].some((n) => n !== null && !entero(n, 1, 99)) ? 'Escribí de 1 a 99 puntos.' : '',
    premio: errorPremios(renglones),
  }
  const hayMal = Object.values(errores).some(Boolean)
  const error = (cual: keyof typeof errores) => intento && errores[cual] ? <span role="alert" className={ALERTA}>{errores[cual]}</span> : null

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (hayMal) return
    guardar.mutate({
      id: v?.id,
      datos: {
        nombre: nombre.trim(), oficial, paseNacional: pase, descripcion: descripcion.trim() || null, formato, cada: frecuencia,
        fechas: cambianDias ? dias.map((d) => `${d}T${hora || '19:00'}`) : null,
        cupo: Number(cupo), mejorDe: Number(partidas) as 1 | 3, pideLista: mazo && formato === 'Construido',
        victoria: Number(ganar), empate: Number(empatar), derrota: Number(perder),
        descartes: Number(descartes ?? 0), asistencia: Number(asistencia ?? 0), extraGanador: Number(extra ?? 0),
        propias: propias.map((t) => t.trim()).filter(Boolean), premios: premiosDe(renglones),
      },
    }, {
      onSuccess: (l) => pide ? void navegar('/admin/tienda/ligas', { state: { aviso: 'Pedido enviado. Cuando un admin apruebe la liga, se publica y te avisamos por mail.' } })
        : void navegar(`/admin/tienda/ligas/${l.id}`, { state: { aviso: v ? 'Cambios guardados.' : `Liga creada. Las ${l.fechas.length} fechas ya están en Eventos.` } }),
    })
  }

  const inicioYFin = dias.length > 1 && [dias[0], dias[dias.length - 1]].map((d) => momentoArgentina(`${d}T12:00:00-03:00`).largo.toLowerCase())
  return (
    <div className="max-w-[600px] flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col gap-4"><Volver to=".." /><h1 className={TITULO}>{v ? 'Editar liga' : 'Crear liga'}</h1></header>
      <form noValidate onSubmit={enviar} className="flex flex-col gap-7">
        {!empezo && (
          <fieldset className="min-w-0 flex flex-col gap-3">
            <legend className={LEYENDA}>Tipo de liga</legend>
            <div role="radiogroup" aria-label="Tipo de liga" className="flex flex-col md:flex-row gap-2">
              <Tipo marcado={oficial} elegir={() => { setOficial(true); setPase(true) }} titulo="Liga oficial">Del circuito de Lairen. Sale armada y la aprueba un admin.</Tipo>
              <Tipo marcado={!oficial} elegir={() => { setOficial(false); setPase(false) }} titulo="Liga de tienda">La armás como quieras.</Tipo>
            </div>
            {oficial && <p className="px-3.5 py-3 bg-dorado-oscuro text-sm leading-5 text-primary-fixed">Viene con 8 fechas, una por semana. Elegí la primera fecha y el resto.</p>}
            <Tilde marcado={pase} cambiar={() => setPase(!pase)} titulo={`Da pase al Nacional ${anio ?? ''}`}>El campeón va directo. Al terminar se juega un repechaje por un lugar más.</Tilde>
            {pide && <p className="text-sm leading-5 text-on-surface-variant">Antes de publicarse, un admin la tiene que aprobar. Te avisamos por mail.</p>}
          </fieldset>
        )}
        <div className="flex flex-col gap-5">
          <Campo etiqueta="Nombre">{(id) => <><input id={id} autoComplete="off" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} className={clase(intento && !!errores.nombre)} />{error('nombre')}</>}</Campo>
          <Campo etiqueta="Descripción (opcional)">{(id) => <textarea id={id} rows={3} maxLength={500} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={clase(false, '!h-auto min-h-24 py-[11px] leading-[22px] resize-y')} />}</Campo>
          <Campo etiqueta="Formato">{(id) => <Selector id={id} valor={formato} cambiar={setFormato}>{FORMATOS.map((f) => <option key={f}>{f}</option>)}</Selector>}</Campo>
          {!empezo && (
            <>
              <div className="flex flex-col gap-2">
                <div className="grid grid-cols-[minmax(0,1fr)_144px] gap-3">
                  <Calendario etiqueta="Primera fecha" texto={textoDia} dia={dia} hoy={hoy} ocupados={ocupados} mal={intento && !!errores.dia} cambiar={setTextoDia} />
                  <Campo etiqueta="Hora">{(id) => <input id={id} type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={clase(false)} />}</Campo>
                </div>
                {error('dia')}
              </div>
              {!oficial && (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-3">
                    <Campo etiqueta="Se juega">{(id) => <Selector id={id} valor={cada} cambiar={(c) => setCada(c as CadaCuanto)}><option value="SEMANA">Cada semana</option><option value="DOS_SEMANAS">Cada 2 semanas</option><option value="MES">Una vez por mes</option></Selector>}</Campo>
                    <Campo etiqueta="Cuántas fechas">{(id) => <Numero id={id} min={2} valor={cantidad} cambiar={setCantidad} mal={intento && !!errores.cantidad} />}</Campo>
                  </div>
                  {error('cantidad')}
                </div>
              )}
              {inicioYFin && (
                <p role="status" className="text-sm leading-5 text-primary-fixed">
                  {dias.length} fechas, del {inicioYFin[0]} al {inicioYFin[1]}. Después podés cambiar cualquiera.
                  {chocan > 0 && ` ${chocan === 1 ? 'Una cae' : `${chocan} caen`} el mismo día que otra liga.`}
                </p>
              )}
            </>
          )}
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Lugares por fecha">{(id) => <Numero id={id} min={4} valor={cupo} cambiar={setCupo} mal={intento && !!errores.cupo} />}</Campo>
              <Campo etiqueta="Cada ronda se juega">{(id) => <Selector id={id} valor={partidas} cambiar={setPartidas}><option value="1">A 1 partida</option><option value="3">Al mejor de 3</option></Selector>}</Campo>
            </div>
            {error('cupo')}
          </div>
          {formato === 'Construido' && <Tilde marcado={mazo} cambiar={() => setMazo(!mazo)} titulo="Pedir lista de mazo">Antes de cada ronda hay 5 minutos para ver el mazo del rival y sidear.</Tilde>}
        </div>
        <fieldset className="min-w-0 flex flex-col gap-2.5">
          <legend className={LEYENDA}>Puntos</legend>
          {empezo ? <p className="text-[15px] leading-[22px] text-on-surface-variant">{comoSuma(v!.reglas)} No se puede cambiar porque la liga ya empezó.</p> : (
            <>
              <div className="grid grid-cols-3 gap-3">
                <Campo etiqueta="Ganar">{(id) => <Numero id={id} min={0} valor={ganar} cambiar={setGanar} />}</Campo>
                <Campo etiqueta="Empatar">{(id) => <Numero id={id} min={0} valor={empatar} cambiar={setEmpatar} />}</Campo>
                <Campo etiqueta="Perder">{(id) => <Numero id={id} min={0} valor={perder} cambiar={setPerder} />}</Campo>
              </div>
              {error('puntos')}
            </>
          )}
        </fieldset>
        <fieldset className="min-w-0 flex flex-col gap-2.5">
          <legend className={LEYENDA}>Reglas (opcional)</legend>
          {!empezo && (
            <>
              <Opcional titulo="No contar las peores fechas" unidad="Cuántas" valor={descartes} cambiar={setDescartes} />
              <Opcional titulo="Puntos por asistir" unidad="Puntos por asistir" valor={asistencia} cambiar={setAsistencia} />
              <Opcional titulo="Puntos extra por ganar la fecha" unidad="Puntos extra" valor={extra} cambiar={setExtra} />
              {error('regla')}
            </>
          )}
          {propias.map((texto, i) => (
            <div key={i} className="flex items-center gap-3">
              <textarea rows={2} maxLength={200} aria-label="Regla propia" value={texto} onChange={(e) => setPropias(propias.map((t, j) => (j === i ? e.target.value : t)))}
                className={clase(false, '!h-auto min-h-17 py-[11px] leading-[22px] resize-y')} />
              <button type="button" aria-label="Sacar esta regla" onClick={() => setPropias(propias.filter((_, j) => j !== i))}
                className="flex-none w-11 h-12 -mr-3 grid place-items-center text-on-surface-variant hover:text-on-surface"><Icono nombre="close" /></button>
            </div>
          ))}
          {propias.length < 20 && <button type="button" onClick={() => setPropias([...propias, ''])} className={`${ENLACE} self-start`}>Escribir una regla propia</button>}
          {propias.length > 0 && <p className="text-sm leading-[22px] text-on-surface-variant">Los puntos de estas reglas los ajustás vos, desde la tabla.</p>}
        </fieldset>
        <Premios renglones={renglones} cambiar={setRenglones} error={intento ? errores.premio : ''} />
        <div className="flex flex-col gap-2">
          <button type="submit" disabled={guardar.isPending} className={`${BOTON_PRINCIPAL} md:self-start`}>{pide ? 'Pedir aprobación' : v ? 'Guardar cambios' : 'Crear liga'}</button>
          {intento && hayMal && <span role="alert" className={ALERTA}>Revisá lo que está marcado en rojo.</span>}
          <Falla error={guardar.error} />
        </div>
        {v && !empezo && <Borrar liga={v} />}
      </form>
    </div>
  )
}

function Borrar({ liga }: { liga: Liga }) {
  const navegar = useNavigate()
  const borrar = useBorrarLiga()
  const anotados = liga.fechas.reduce((s, f) => s + f.anotados, 0)
  const fechas = liga.fechas.length === 1 ? 'Se borra también su fecha' : `Se borran también sus ${liga.fechas.length} fechas`
  return (
    <PreguntarAntes boton="Borrar la liga" pregunta={`¿Borrás ${liga.nombre}?`} si="Sí, borrarla" ocupado={borrar.isPending} error={borrar.error}
      detalle={`${fechas}${!anotados ? '.' : anotados === 1 ? ' y le avisamos por mail al anotado.' : ' y les avisamos por mail a los anotados.'}`}
      hacer={() => borrar.mutate(liga.id, { onSuccess: () => void navegar('/admin/tienda/ligas', { state: { aviso: `Borraste ${liga.nombre}.` } }) })} />
  )
}

function Tipo({ marcado, elegir, titulo, children }: { marcado: boolean; elegir: () => void; titulo: string; children: ReactNode }) {
  return (
    <label className={`flex-1 min-w-0 flex items-start gap-3 px-4 py-3.5 border cursor-pointer ${marcado ? 'bg-dorado-oscuro border-primary' : 'bg-surface-container-low border-transparent'}`}>
      <input type="radio" name="tipo" checked={marcado} onChange={elegir} className="flex-none w-5 h-5 mt-px accent-primary" />
      <span className="flex flex-col gap-0.5"><span className="text-base leading-[22px] font-semibold">{titulo}</span><span className="text-sm leading-5 text-on-surface-variant">{children}</span></span>
    </label>
  )
}

function Numero({ id, min, valor, cambiar, mal = false }: { id: string; min: number; valor: string; cambiar: (v: string) => void; mal?: boolean }) {
  return <input id={id} type="number" inputMode="numeric" min={min} value={valor} onChange={(e) => cambiar(e.target.value)} className={clase(mal)} />
}

/** Una regla con su número, que aparece al tildarla. */
function Opcional({ titulo, unidad, valor, cambiar }: { titulo: string; unidad: string; valor: string | null; cambiar: (v: string | null) => void }) {
  return (
    <div className="flex items-center gap-3 min-h-12">
      <div className="flex-1 min-w-0"><Tilde marcado={valor !== null} cambiar={() => cambiar(valor === null ? '1' : null)} titulo={titulo} /></div>
      {valor !== null && <div className="flex-none w-21"><input type="number" inputMode="numeric" min={1} aria-label={unidad} value={valor} onChange={(e) => cambiar(e.target.value)} className={clase(false)} /></div>}
    </div>
  )
}
