// Admin → Pendientes: las tiendas nuevas, las ligas oficiales (o con pase) y los historiales que esperan una respuesta.

import { useState, type ReactNode } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useHistorialesPendientes, useLigasPendientes, usePedidosTienda, useResolverHistorial, useResolverPedidoTienda, useRevisarLiga,
  useTemporadas, useTodasLasTiendas } from '../../api/consultas'
import type { LigaPedida } from '../../api/tipos'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { comoSuma, enFila } from '../../torneo/liga'
import { ALERTA, AVISO, BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, ENLACE, SUBTITULO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { delDia, haceDias, momentoArgentina, normalizar } from '../../ui/formato'
import { linkGoogleMaps } from '../../ui/mapas'
import { cuandoJuega, dondeQueda, linkWhatsapp, lugarDe } from '../../ui/tiendas'
import { Campo, clase } from '../tienda/campos'
import { Falla } from '../tienda/piezas'
import { Arco, Cabecera, Datos, Fila, Lista, LoJugado } from './lista'

export function Pendientes() {
  useTitulo('Pendientes')
  const tiendas = usePedidosTienda()
  const ligas = useLigasPendientes()
  const historiales = useHistorialesPendientes()
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso
  const fallo = [tiendas, ligas, historiales].find((c) => c.isError)
  const nuevas = tiendas.data?.filter((p) => p.estado === 'PENDIENTE') ?? []
  return (
    <div className="max-w-[820px] flex flex-col gap-7 md:gap-8.5">
      <h1 className={TITULO}>Pendientes</h1>
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      {fallo && <MensajeError error={fallo.error} reintentar={() => void fallo.refetch()} />}
      <Grupo titulo="Tiendas">{nuevas.map((p) => <Fila key={p.id} a={`tiendas/${p.id}`} titulo={p.nombre} detalle={dondeQueda(p)} lado={haceDias(p.cambiadoEn)} />)}</Grupo>
      <Grupo titulo="Ligas oficiales">{(ligas.data ?? []).map((l) => (
        <Fila key={l.id} a={`ligas/${l.id}`} titulo={l.nombre} detalle={`${l.tienda}${l.paseNacional ? ', da pase al Nacional' : ''}`} lado={haceDias(l.creadaEn)} />
      ))}</Grupo>
      <Grupo titulo="Historiales">{(historiales.data ?? []).map((h) => (
        <Fila key={h.id} a={`historiales/${h.id}`} titulo={h.nombre} detalle={`Dice que es ${quienEs(h.registro)}`} lado={haceDias(h.creadoEn)} />
      ))}</Grupo>
      {tiendas.isPending || ligas.isPending || historiales.isPending ? <Cargando />
        : !fallo && !nuevas.length && !ligas.data?.length && !historiales.data?.length && <p className="text-[15px] leading-[22px] text-on-surface-variant">No hay nada para revisar.</p>}
    </div>
  )
}

const quienEs = ({ nombre, tiendas }: { nombre: string; tiendas: string[] }) => `${nombre}, de ${enFila(tiendas)}`

function Grupo({ titulo, children }: { titulo: string; children: ReactNode[] }) {
  if (!children.length) return null
  return (
    <section aria-label={titulo} className="min-w-0 flex flex-col gap-2.5">
      <h2 className={SUBTITULO}>{titulo}</h2>
      <Lista etiqueta={titulo}>{children}</Lista>
    </section>
  )
}

/** Aprobar o rechazar con un motivo; al terminar vuelve a Pendientes con el aviso. */
function Decidir({ si, puede = true, quien, listo, resolver }: {
  si: string; puede?: boolean; quien: string; listo: string
  resolver: { mutate: (motivo: string | undefined, o: { onSuccess: () => void }) => void; isPending: boolean; error: unknown }
}) {
  const ir = useNavigate()
  const [rechaza, setRechaza] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [revisar, setRevisar] = useState(false)
  const mandar = (m: string | undefined, aviso: string) =>
    resolver.mutate(m, { onSuccess: () => void ir('/admin/pendientes', { state: { aviso } }) })
  if (!rechaza) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col md:flex-row gap-2">
          {puede && <button type="button" disabled={resolver.isPending} onClick={() => mandar(undefined, listo)} className={BOTON_PRINCIPAL}>{si}</button>}
          <button type="button" disabled={resolver.isPending} onClick={() => setRechaza(true)} className={BOTON_PELIGRO}>Rechazar</button>
        </div>
        <Falla error={resolver.error} />
      </div>
    )
  }
  return (
    <form aria-label="Rechazar" noValidate className="flex flex-col gap-3.5 p-4 bg-surface-container-low"
      onSubmit={(e) => { e.preventDefault(); setRevisar(true); if (motivo.trim()) mandar(motivo.trim(), `Pedido rechazado. Le avisamos a ${quien} por mail.`) }}>
      <Campo etiqueta="Por qué lo rechazás">{(id) => (
        <>
          <textarea id={id} rows={3} maxLength={200} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={clase(revisar && !motivo.trim(), '!h-auto min-h-24 py-3 resize-y')} />
          {revisar && !motivo.trim() && <span role="alert" className={ALERTA}>Escribí el motivo.</span>}
          <span className="text-sm leading-5 text-on-surface-variant">Le llega por mail a {quien}. Puede corregirlo y pedirlo de nuevo.</span>
        </>
      )}</Campo>
      <Falla error={resolver.error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={resolver.isPending} className={`${BOTON_PELIGRO} flex-[1_1_120px]`}>Rechazar</button>
        <button type="button" onClick={() => { setRechaza(false); setMotivo(''); setRevisar(false) }} className={`${BOTON_SECUNDARIO} flex-[1_1_120px]`}>Cancelar</button>
      </div>
    </form>
  )
}

const DETALLE = 'max-w-[820px] flex flex-col gap-7'
const Ojo = ({ children }: { children: ReactNode }) => <p role="alert" className="px-4 py-3.5 border border-[#a12a2a] text-[15px] leading-[22px] text-error">{children}</p>
const YaNoEsta = () => <Vacio titulo="Ese pedido ya no está">Lo resolvieron o lo cancelaron.</Vacio>

/** La calle, para reconocer dos veces el mismo local. */
const calle = (direccion: string | null) => normalizar(direccion?.split(',')[0] ?? '').trim()

export function PedidoDeTienda() {
  const id = useIdParam('id')
  const pedidos = usePedidosTienda()
  const p = pedidos.data?.find((x) => x.id === id && x.estado === 'PENDIENTE')
  const ya = useTodasLasTiendas().data?.find((t) => p && calle(t.direccion) === calle(p.direccion) && t.provincia === p.provincia)
  const resolver = useResolverPedidoTienda()
  useTitulo(p?.nombre ?? 'Tienda nueva')
  if (pedidos.isPending) return <Cargando />
  if (pedidos.isError) return <MensajeError error={pedidos.error} reintentar={() => void pedidos.refetch()} />
  if (!p) return <YaNoEsta />
  return (
    <div className={DETALLE}>
      <Cabecera volver="/admin/pendientes" que="Tienda nueva" titulo={p.nombre} antes={<Arco nombre={p.nombre} logo={p.logo && `data:image;base64,${p.logo}`} grande />} />
      {ya && <Ojo>{ya.nombre} ya está registrada en esa dirección.</Ojo>}
      <div>
        <Datos datos={[['Dirección', p.direccion], ['Lugar', lugarDe(p)], ['Días', cuandoJuega(p.diasJuego.join(', '))?.slice('Juega '.length).replace(/^l/, 'L')],
          ['WhatsApp', p.whatsapp], ['Instagram', p.instagram && `@${p.instagram}`], ['La registró', `${p.usuario}, ${p.email}`]]} />
        <div className="flex flex-wrap gap-x-6 pt-1.5 border-t border-surface-container-highest">
          <a href={linkGoogleMaps(`${p.direccion}, ${lugarDe(p)}`)} target="_blank" rel="noopener noreferrer" className={`${ENLACE} inline-flex items-center`}>Ver en el mapa</a>
          <a href={linkWhatsapp(p.whatsapp, p.provincia)} target="_blank" rel="noopener noreferrer" className={`${ENLACE} inline-flex items-center`}>Escribir por WhatsApp</a>
        </div>
      </div>
      <Decidir si="Aprobar tienda" quien={p.usuario} listo={`${p.nombre} ya aparece en la lista. Le avisamos a ${p.usuario} por mail.`}
        resolver={{ ...resolver, mutate: (motivo, o) => resolver.mutate({ id: p.id, motivo }, o) }} />
    </div>
  )
}

/** "8 fechas, los viernes del 5 de febrero al 26 de marzo, 19:00". */
function textoFechas({ fechas }: LigaPedida) {
  const cuando = fechas.flatMap((f) => (f.inicio ? [f.inicio] : [])).map((i) => ({ ...momentoArgentina(i), i }))
  const cuantas = `${fechas.length} ${fechas.length === 1 ? 'fecha' : 'fechas'}`
  if (!cuando.length) return cuantas
  const [uno, otro] = [cuando[0], cuando.at(-1)!]
  const dia = uno.dia.toLowerCase()
  const dias = cuando.every((c) => c.dia === uno.dia) ? `, los ${dia.endsWith('s') ? dia : `${dia}s`}` : ','
  return `${cuantas}${dias} del ${delDia(uno.i)} al ${delDia(otro.i)}, ${uno.hora}`
}

export function PedidoDeLiga() {
  const id = useIdParam('id')
  const ligas = useLigasPendientes()
  const l = ligas.data?.find((x) => x.id === id)
  const anio = useTemporadas().data?.find((t) => t.abierta)?.anio
  const revisar = useRevisarLiga()
  useTitulo(l?.nombre ?? 'Liga oficial')
  if (ligas.isPending) return <Cargando />
  if (ligas.isError) return <MensajeError error={ligas.error} reintentar={() => void ligas.refetch()} />
  if (!l) return <YaNoEsta />
  const quien = l.usuario ?? l.tienda
  return (
    <div className={DETALLE}>
      <Cabecera volver="/admin/pendientes" que={l.oficial ? 'Liga oficial' : 'Liga con pase'} titulo={l.nombre} />
      <Datos datos={[['Tienda', l.tienda], ['Fechas', textoFechas(l)], ['Formato', `${l.formato}${l.pideLista ? ', con lista de mazo' : ''}`],
        ['Lugares por fecha', `${l.cupo}`], ['Puntos', comoSuma(l.reglas)],
        [`Pase al Nacional ${anio ?? ''}`.trim(), l.paseNacional ? 'Sí: el campeón y el que gane el repechaje' : 'No'],
        ['La pidió', [l.usuario, l.email].filter(Boolean).join(', ')]]} />
      <Decidir si="Aprobar liga" quien={quien} listo={`${l.nombre} ya está publicada en Ligas. La tienda abre la inscripción de cada fecha. Le avisamos a ${quien} por mail.`}
        resolver={{ ...revisar, mutate: (motivo, o) => revisar.mutate({ id: l.id, motivo }, o) }} />
    </div>
  )
}

export function PedidoDeHistorial() {
  const id = useIdParam('id')
  const historiales = useHistorialesPendientes()
  const h = historiales.data?.find((x) => x.id === id)
  const resolver = useResolverHistorial()
  useTitulo(h ? `Historial de ${h.nombre}` : 'Sumar historial')
  if (historiales.isPending) return <Cargando />
  if (historiales.isError) return <MensajeError error={historiales.error} reintentar={() => void historiales.refetch()} />
  if (!h) return <YaNoEsta />
  const choque = h.quiere.map((j) => j.eventoId).filter((e) => h.tiene.some((j) => j.eventoId === e))
  return (
    <div className={DETALLE}>
      <Cabecera volver="/admin/pendientes" que="Sumar historial" titulo={h.nombre} />
      {h.choque && <Ojo>{h.nombre} y {h.registro.nombre} jugaron el mismo evento: {h.choque}. No pueden ser la misma persona.</Ojo>}
      <Datos datos={[['Cuenta', [h.username, h.email].filter(Boolean).join(', ')], ['Creada', delDia(h.cuentaCreadaEn)], ['Dice que es', quienEs(h.registro)]]} />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-7 md:gap-12 items-start">
        <LoJugado titulo="Quiere sumar" jugados={h.quiere} choque={choque} vacio="No jugó ningún evento." />
        <LoJugado titulo="Ya tiene" jugados={h.tiene} choque={choque} vacio="Todavía no jugó ningún evento." />
      </div>
      <Decidir si="Es la misma persona" puede={!h.choque} quien={h.username} listo={`Listo. Los resultados de ${h.registro.nombre} ahora son de ${h.nombre}.`}
        resolver={{ ...resolver, mutate: (motivo, o) => resolver.mutate({ id: h.id, motivo }, o) }} />
    </div>
  )
}
