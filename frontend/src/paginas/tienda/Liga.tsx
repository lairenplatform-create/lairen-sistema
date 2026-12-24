// Una liga de la tienda (/admin/tienda/ligas/:ligaId): en curso, la tabla con sus ajustes y las fechas; cerrada, el
// campeón, los pases con el repechaje y la tabla final.

import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useArmarRepechaje, useCambioFecha, useCerrarLiga, useMiTablaLiga, useQuienesRepechaje, useTemporadas } from '../../api/consultas'
import type { Liga as DatosDeLiga, TablaLiga } from '../../api/tipos'
import { ListaPremios } from '../../componentes/evento/PremiosEvento'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { diaSiguiente, enFila, fechasDe, puntos, renglonesDe, type FechaLiga } from '../../torneo/liga'
import { Arcos } from '../../ui/Arcos'
import { ALERTA, AVISO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, ENLACE, SUBTITULO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Pestanas } from '../../ui/filtros'
import { entradaArgentina, momentoArgentina } from '../../ui/formato'
import { Volver } from '../../ui/Volver'
import { Campo, clase } from './campos'
import { Corona, Falla } from './piezas'
import { TablaConAjustes } from './TablaConAjustes'

const DORADO = 'bg-[linear-gradient(120deg,#3d2e10,#1b1b20_70%)]'
const GRIS = 'text-[15px] leading-[22px] text-on-surface-variant'
type Avisar = (texto: string) => void

export function Liga() {
  const id = useIdParam('ligaId')
  const tabla = useMiTablaLiga(id)
  const [aviso, setAviso] = useState((useLocation().state as { aviso?: string } | null)?.aviso ?? '')
  useTitulo(tabla.data?.liga.nombre ?? 'Liga')
  if (tabla.isPending) return <Cargando />
  if (tabla.isError) return <MensajeError error={tabla.error} reintentar={() => void tabla.refetch()} />
  return tabla.data.liga.cerrada ? <Final tabla={tabla.data} aviso={aviso} avisar={setAviso} /> : <EnCurso tabla={tabla.data} aviso={aviso} avisar={setAviso} />
}

const tipo = (l: DatosDeLiga) => `${l.oficial ? ' · Liga oficial' : ''}${l.paseNacional ? ' · Da pase al Nacional' : ''}`
const jugadasDe = (l: DatosDeLiga) => l.fechas.filter((f) => f.estado === 'TERMINADA').length

function Descripcion({ liga }: { liga: DatosDeLiga }) {
  return liga.descripcion ? <p className={`${GRIS} max-w-[680px] whitespace-pre-line`}>{liga.descripcion}</p> : null
}

// ---------------------------------------------------------------- en curso

function EnCurso({ tabla, aviso, avisar }: { tabla: TablaLiga; aviso: string; avisar: Avisar }) {
  const { liga } = tabla
  const [ver, setVer] = useState<'tabla' | 'fechas'>(aviso ? 'fechas' : 'tabla')
  const [seguro, setSeguro] = useState(false)
  const cerrar = useCerrarLiga(liga.id)
  const cambio = useCambioFecha(liga.id)
  const jugadas = jugadasDe(liga)
  const n = liga.fechas.findIndex((f) => f.estado !== 'TERMINADA')
  const sigue = liga.fechas[n]
  const filas = renglonesDe(tabla)
  const preguntar = () => { setSeguro(true); avisar(''); window.scrollTo(0, 0) }

  return (
    <div className="flex flex-col gap-5.5 md:gap-8">
      <header className="flex flex-col gap-3.5">
        <Volver to=".." />
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-1">
          <h1 className={TITULO}>{liga.nombre}</h1>
          <Link to="editar" className={`${ENLACE} inline-flex items-center`}>Editar</Link>
        </div>
        <div className="flex flex-col gap-2">
          <Arcos liga={liga} medida="w-[22px] h-[29px] md:w-7 md:h-[37px]" />
          <span className="text-[15px] leading-5 text-on-surface-variant">{jugadas} de {liga.fechas.length} fechas jugadas{tipo(liga)}</span>
        </div>
        <Descripcion liga={liga} />
      </header>
      {liga.estado === 'PENDIENTE' && <p className={AVISO}>Esperando que la apruebe un admin. Te avisamos por mail.</p>}
      {liga.estado === 'RECHAZADO' && <p role="alert" className={ALERTA}>No la aprobaron: {liga.motivoRechazo} Editala y volvé a pedir la aprobación.</p>}
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      {seguro && (
        <section role="alert" className="flex flex-col gap-3.5 p-4 bg-dorado-oscuro">
          <p className="text-[15px] leading-[22px]"><strong className="font-semibold">¿Cerramos la liga?</strong> {textoCierre(liga, filas[0])}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={cerrar.isPending} className={BOTON_PRINCIPAL}
              onClick={() => cerrar.mutate('cerrar', { onSuccess: () => avisar('Liga cerrada. Ya aparece en las anteriores de tu página.') })}>Sí, cerrarla</button>
            <button type="button" onClick={() => setSeguro(false)} className={BOTON_SECUNDARIO}>Todavía no</button>
          </div>
          <Falla error={cerrar.error} />
        </section>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] items-start gap-5.5 lg:gap-14">
        <div className="contents lg:flex lg:flex-col lg:gap-9 lg:order-2">
          <div className="order-1 empty:hidden">
            {sigue && (
              <section aria-label="La que sigue" className={`flex flex-col gap-3.5 px-4 py-4.5 lg:px-7 lg:py-6 ${DORADO}`}>
                <div>
                  <span className="block text-sm leading-5 text-primary-fixed">{sigue.inicio && `${momentoArgentina(sigue.inicio).largo}, ${momentoArgentina(sigue.inicio).hora}`}</span>
                  <h2 className="font-headline-sm text-[26px] lg:text-[30px] leading-[1.2] font-semibold">Fecha {n + 1}</h2>
                  <span className="block pt-1 text-[15px] leading-5 text-on-surface-variant">
                    {sigue.estado === 'EN_CURSO' ? 'Se juega ahora' : sigue.publicado ? `${sigue.anotados} de ${sigue.cupo} anotados` : 'Inscripción sin abrir'}
                  </span>
                </div>
                {sigue.publicado || sigue.estado === 'EN_CURSO' ? <Link to={`/admin/tienda/eventos/${sigue.id}`} className={`${BOTON_PRINCIPAL} lg:self-start`}>Abrir la fecha</Link>
                  : liga.estado === 'APROBADO' && (
                    <button type="button" disabled={cambio.isPending} className={`${BOTON_PRINCIPAL} lg:self-start`}
                      onClick={() => cambio.mutate({ abrir: sigue.id }, { onSuccess: () => avisar(avisoAbierta(n)) })}>Abrir inscripción</button>
                  )}
                <Falla error={cambio.error} />
              </section>
            )}
            {!sigue && jugadas > 0 && !seguro && (
              <section aria-label="Cerrar la liga" className={`flex flex-col gap-3.5 px-4 py-4.5 lg:px-7 lg:py-6 ${DORADO}`}>
                <h2 className="font-headline-sm text-[26px] lg:text-[30px] leading-[1.2] font-semibold">Se jugaron todas las fechas</h2>
                <button type="button" onClick={preguntar} className={`${BOTON_PRINCIPAL} lg:self-start`}>Cerrar la liga</button>
              </section>
            )}
          </div>
          <div className="order-3 flex flex-col items-start gap-5.5 lg:gap-9 empty:hidden">
            {liga.premios.length > 0 && <section aria-label="Premios" className="w-full flex flex-col gap-1"><h2 className={SUBTITULO}>Premios</h2><ListaPremios premios={liga.premios} /></section>}
            {jugadas > 0 && sigue?.estado === 'PROXIMA' && !seguro && <button type="button" onClick={preguntar} className={ENLACE}>Cerrar la liga antes</button>}
          </div>
        </div>
        <div className="order-2 lg:order-1 min-w-0 flex flex-col gap-5.5 lg:gap-5">
          <Pestanas etiqueta="Qué ver" valor={ver} elegir={setVer} opciones={[{ valor: 'tabla', texto: 'Tabla' }, { valor: 'fechas', texto: 'Fechas' }]} />
          {ver === 'tabla' ? <TablaConAjustes tabla={tabla} /> : <Fechas tabla={tabla} avisar={avisar} />}
        </div>
      </div>
    </div>
  )
}

const avisoAbierta = (i: number) => `Inscripción abierta. Ya se pueden anotar a la fecha ${i + 1}.`

function textoCierre(liga: DatosDeLiga, primero?: { nombre: string; puntos: number }) {
  const faltan = liga.fechas.filter((f) => f.estado === 'PROXIMA')
  const anotados = faltan.reduce((s, f) => s + f.anotados, 0)
  return [
    primero && `Gana ${primero.nombre} con ${puntos(primero.puntos)}.`,
    liga.paseNacional && 'Después armás el repechaje.',
    faltan.length && `${faltan.length === 1 ? 'Se cancela la fecha que falta' : `Se cancelan las ${faltan.length} fechas que faltan`}${anotados
      ? anotados === 1 ? ' y le avisamos al anotado.' : ` y les avisamos a los ${anotados} anotados.` : '.'}`,
  ].filter(Boolean).join(' ')
}

// ---------------------------------------------------------------- las fechas

function Fechas({ tabla, avisar }: { tabla: TablaLiga; avisar: Avisar }) {
  const { liga } = tabla
  const [abierta, setAbierta] = useState<number>()
  const agregar = useCambioFecha(liga.id)
  const ultima = liga.fechas.at(-1)?.inicio
  const sumar = () => {
    const hoy = entradaArgentina(new Date().toISOString()).slice(0, 10)
    const [dia, hora] = ultima ? entradaArgentina(ultima).split('T') : [hoy, '19:00']
    let otro = diaSiguiente(dia, liga.cada)
    while (otro < hoy) otro = diaSiguiente(otro, liga.cada)
    agregar.mutate({ agregar: `${otro}T${hora}` }, { onSuccess: (l) => { avisar(''); setAbierta(l.fechas.find((f) => !liga.fechas.some((x) => x.id === f.id))?.id) } })
  }
  return (
    <div className="flex flex-col gap-1">
      <ol aria-label="Fechas" className="flex flex-col gap-1">
        {fechasDe(tabla).map((f, i) => (
          <li key={f.eventoId}>
            <Fecha fecha={f} i={i} liga={liga} abierta={abierta === f.eventoId} avisar={avisar}
              abrir={(on) => { setAbierta(on ? f.eventoId : undefined); if (on) avisar('') }} />
          </li>
        ))}
      </ol>
      {!(liga.oficial && liga.fechas.length >= 8) && <button type="button" disabled={agregar.isPending} onClick={sumar} className={`${ENLACE} self-start mt-2`}>Agregar una fecha</button>}
      <Falla error={agregar.error} />
    </div>
  )
}

function Fecha({ fecha: f, i, liga, abierta, abrir, avisar }: {
  fecha: FechaLiga; i: number; liga: DatosDeLiga; abierta: boolean; abrir: (on: boolean) => void; avisar: Avisar
}) {
  const datos = liga.fechas[i]
  const m = f.inicio ? momentoArgentina(f.inicio) : null
  const jugada = f.estado === 'TERMINADA'
  const detalle = jugada ? `${f.puestos.length} jugadores` : f.estado === 'EN_CURSO' ? 'Se juega ahora'
    : [m?.hora, datos.publicado ? `${datos.anotados} de ${datos.cupo} anotados` : 'sin abrir'].filter(Boolean).join(', ')
  const fila = 'w-full flex items-center gap-3.5 md:gap-5 min-h-20 px-3 md:px-4.5 py-2 text-left'
  const adentro = (
    <>
      <span className="flex-none w-11 text-center text-[13px] leading-[17px] text-on-surface-variant">
        {m?.semana}<span className="block font-headline-sm text-[28px] leading-7 font-semibold text-on-surface lining-nums">{m?.numero}</span>{m?.mes}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-headline-sm text-xl md:text-[23px] leading-[1.2]">{f.titulo}</span>
        <span className="block pt-[3px] text-sm leading-[19px] text-on-surface-variant">{detalle}</span>
      </span>
    </>
  )
  if (f.estado === 'EN_CURSO') {
    return <Link to={`/admin/tienda/eventos/${f.eventoId}`} className={`${fila} border border-surface-container-highest`}>{adentro}<span className="text-sm text-primary underline">Abrir la fecha</span></Link>
  }
  return (
    <div className={`${jugada || abierta ? 'bg-surface-container-low' : ''} border ${jugada ? 'border-transparent' : 'border-surface-container-highest'}`}>
      <button type="button" aria-expanded={abierta} onClick={() => abrir(!abierta)} className={fila}>
        {adentro}
        {jugada ? <span className="flex-none max-w-[40%] flex items-center gap-[7px] text-[15px] font-bold text-primary"><Corona />{f.puestos[0]?.nombre}</span>
          : <span className="flex-none text-sm text-primary underline">Cambiar</span>}
      </button>
      {abierta && jugada && (
        <ol aria-label={`Primeros de ${f.titulo}`} className="px-3 md:px-4.5 pb-2.5">
          {f.puestos.slice(0, 8).map((p) => (
            <li key={p.posicion} className="flex gap-2 py-2.5 border-t border-surface-container-highest text-[15px] leading-5">
              <span className="w-8.5 text-outline">{p.posicion}.º</span><span className="flex-1 font-semibold">{p.nombre}</span><strong className="datos">{puntos(p.puntos)}</strong>
            </li>
          ))}
        </ol>
      )}
      {abierta && !jugada && <Cambiar i={i} liga={liga} listo={(texto) => { abrir(false); avisar(texto) }} />}
    </div>
  )
}

function Cambiar({ i, liga, listo }: { i: number; liga: DatosDeLiga; listo: Avisar }) {
  const f = liga.fechas[i]
  const cambio = useCambioFecha(liga.id)
  const antes = f.inicio ? entradaArgentina(f.inicio) : ''
  const [dia, setDia] = useState(antes.slice(0, 10))
  const [hora, setHora] = useState(antes.slice(11))
  const inicio = `${dia}T${hora}`
  const guardar = () => {
    if (inicio === antes) return listo('')
    cambio.mutate({ mover: f.id, inicio }, { onSuccess: () => listo(`Fecha cambiada.${!f.anotados ? '' : f.anotados === 1 ? ' Le avisamos al anotado.' : ` Les avisamos a los ${f.anotados} anotados.`}`) })
  }
  const m = f.inicio ? momentoArgentina(f.inicio) : null
  return (
    <div className="flex flex-col gap-3 px-3 md:px-4.5 pt-1 pb-3.5">
      <div className="max-w-[420px] grid grid-cols-[minmax(0,1fr)_144px] gap-3">
        <Campo etiqueta="Fecha">{(id) => <input id={id} type="date" value={dia} onChange={(e) => setDia(e.target.value)} className={clase(false)} />}</Campo>
        <Campo etiqueta="Hora">{(id) => <input id={id} type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={clase(false)} />}</Campo>
      </div>
      {(!dia || !hora) && <span role="alert" className={ALERTA}>Completá la fecha y la hora.</span>}
      <Falla error={cambio.error} />
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
        <button type="button" disabled={!dia || !hora || cambio.isPending} onClick={guardar} className={BOTON_PRINCIPAL}>Guardar</button>
        {!f.publicado && liga.estado === 'APROBADO' && (
          <button type="button" disabled={cambio.isPending} className={ENLACE} onClick={() => cambio.mutate({ abrir: f.id }, { onSuccess: () => listo(avisoAbierta(i)) })}>Abrir inscripción</button>
        )}
        {!f.anotados && liga.fechas.length > 2 && (
          <button type="button" disabled={cambio.isPending} className={`${ENLACE} !text-error`}
            onClick={() => cambio.mutate({ sacar: f.id }, { onSuccess: () => listo(m ? `Sacaste la fecha del ${m.largo.split(' ').slice(1).join(' ')}.` : 'Sacaste la fecha.') })}>Sacar esta fecha</button>
        )}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- cerrada

function Final({ tabla, aviso, avisar }: { tabla: TablaLiga; aviso: string; avisar: Avisar }) {
  const { liga, finales } = tabla
  const reabrir = useCerrarLiga(liga.id)
  const podio = finales.slice(0, Math.max(3, ...liga.premios.map((p) => p.hasta)))
  return (
    <div className="max-w-[820px] flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col gap-3.5">
        <Volver to=".." />
        <div className="flex flex-col gap-1.5">
          <span className="text-[15px] leading-5 text-primary-fixed">{jugadasDe(liga)} fechas, {finales.length} jugadores{tipo(liga)}</span>
          <h1 className={TITULO}>{liga.nombre}</h1>
        </div>
        <Descripcion liga={liga} />
      </header>
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      <section aria-label="Campeón" className={`flex flex-col gap-4.5 px-4 pt-5.5 pb-2 md:px-8 md:pt-7 md:pb-3 ${DORADO}`}>
        <div className="flex flex-col gap-1.5">
          <span className="text-[15px] leading-5 text-on-surface-variant">Campeón</span>
          <strong className="flex items-center gap-3 font-headline-lg text-[44px] md:text-[60px] leading-[1.05] font-semibold text-primary"><Corona className="text-[32px]" /><span className="min-w-0 break-words">{finales[0]?.nombre}</span></strong>
        </div>
        <ol>
          {podio.map((f) => (
            <li key={f.posicion} className="flex items-center gap-3.5 py-3 border-t border-[#5a4620]">
              <Puesto n={f.posicion} className="text-2xl" />
              <span className="flex-1 min-w-0 text-[15px] leading-5 font-semibold">{f.nombre}<span className="block text-sm font-normal text-on-surface-variant">{liga.premios.find((p) => p.desde <= f.posicion && f.posicion <= p.hasta)?.descripcion}</span></span>
              <span className="flex-none text-[15px] text-on-surface-variant datos">{puntos(f.total)}</span>
            </li>
          ))}
        </ol>
      </section>
      {liga.paseNacional && finales.length > 0 && <Pases tabla={tabla} />}
      <section aria-label="Tabla final" className="flex flex-col gap-3">
        <h2 className={SUBTITULO}>Tabla final</h2>
        <TablaConAjustes tabla={tabla} />
      </section>
      <button type="button" disabled={reabrir.isPending} className={`${ENLACE} self-start`}
        onClick={() => reabrir.mutate('reabrir', { onSuccess: () => { avisar('La liga está abierta otra vez.'); window.scrollTo(0, 0) } })}>Reabrir la liga</button>
      <Falla error={reabrir.error} />
    </div>
  )
}

const Puesto = ({ n, className }: { n: number; className: string }) =>
  <span className={`flex-none w-[30px] font-headline-sm leading-none font-semibold text-primary lining-nums ${className}`}>{n}.º</span>

function Pases({ tabla: { liga, finales } }: { tabla: TablaLiga }) {
  const anio = useTemporadas().data?.find((t) => t.abierta)?.anio
  const directos = finales.filter((f) => f.clasificado)
  const saltados = finales.filter((f) => !f.clasificado && f.posicion < (directos.at(-1)?.posicion ?? 0)).map((f) => f.nombre)
  return (
    <section aria-label="Pases al Nacional" className="flex flex-col gap-3.5">
      <h2 className={SUBTITULO}>Pases al Nacional {anio}</h2>
      <div className="flex items-center gap-3.5 px-4 py-3.5 bg-dorado-oscuro">
        <span className="flex-none text-sm text-on-surface-variant">Pase directo</span>
        <strong className="flex-1 min-w-0 text-right font-headline-sm text-2xl leading-[1.1] font-semibold text-primary">{enFila(directos.map((f) => f.nombre)) || 'Nadie'}</strong>
      </div>
      {saltados.length > 0 && <p className="text-sm leading-5 text-on-surface-variant">{enFila(saltados)} ya {saltados.length === 1 ? 'tenía' : 'tenían'} pase, así que va al siguiente.</p>}
      <Repechaje liga={liga} jugaron={finales.length} />
    </section>
  )
}

function Repechaje({ liga, jugaron }: { liga: DatosDeLiga; jugaron: number }) {
  const juegan = useQuienesRepechaje(liga.id).data
  const armar = useArmarRepechaje()
  const [dia, setDia] = useState('')
  const [ahora] = useState(Date.now)
  const ultima = liga.fechas.at(-1)?.inicio
  const m = liga.repechajeInicio ? momentoArgentina(liga.repechajeInicio) : null
  const cuantos = jugaron < 16 ? 4 : 8
  const textoComo = liga.repechajePendiente
    ? `Juegan los ${cuantos} que siguen sin pase, eliminación directa: con ${jugaron} jugadores en la liga, son ${cuantos}. El que gana va al Nacional. Vos solo elegís el día.`
    : m ? `Eliminación directa entre los ${juegan?.length ?? cuantos} que siguen sin pase. El que gana va al Nacional.` : ''
  return (
    <div className="flex flex-col gap-3 pt-1.5">
      <h3 className="text-[17px] leading-[22px] font-semibold">Repechaje</h3>
      {textoComo && <p className="text-sm leading-5 text-on-surface-variant">{textoComo}</p>}
      <ol aria-label="Juegan el repechaje" className="empty:hidden">
        {juegan?.map((f, i) => (
          <li key={f.posicion} className="flex items-center gap-3.5 py-2.5 border-t border-[#5a4620]">
            <Puesto n={i + 1} className="text-xl" />
            <span className="flex-1 min-w-0 text-[15px] leading-5 font-semibold">{f.nombre}<span className="block text-[13px] leading-[18px] font-normal text-on-surface-variant">{f.posicion}.º en la liga, {puntos(f.total)}</span></span>
          </li>
        ))}
      </ol>
      {liga.repechajePendiente && (
        <div className="flex flex-col md:flex-row md:items-end gap-2.5 md:gap-3">
          <div className="md:w-60"><Campo etiqueta="Día del repechaje">{(id) => <input id={id} type="date" value={dia} onChange={(e) => setDia(e.target.value)} className={clase(false)} />}</Campo></div>
          <button type="button" disabled={!dia || armar.isPending} className={BOTON_PRINCIPAL}
            onClick={() => armar.mutate({ liga: liga.id, inicio: `${dia}T${ultima ? entradaArgentina(ultima).slice(11) : '19:00'}` })}>Crear el repechaje</button>
        </div>
      )}
      <Falla error={armar.error} />
      {m && <p role="status" className="px-4 py-3.5 bg-surface-container-low text-[15px] leading-[22px]">{Date.parse(liga.repechajeInicio!) < ahora ? `El repechaje fue el ${m.largo.toLowerCase()}.`
        : `Repechaje creado para el ${m.largo.toLowerCase()}. Ya está en Eventos y les avisamos a los ${juegan?.length}.`}</p>}
      {!liga.repechajePendiente && !m && <p role="status" className="px-4 py-3.5 bg-surface-container-low text-[15px] leading-[22px]">{armar.data?.mensaje ?? 'No hizo falta jugar el repechaje.'}</p>}
    </div>
  )
}
