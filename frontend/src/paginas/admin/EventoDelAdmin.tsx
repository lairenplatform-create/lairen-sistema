// Crear un evento que maneja una tienda (/admin/eventos/nuevo) o cambiar uno que no empezó (/:eventoId/editar).

import { useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { useBorrarEvento, useEquipos, useEventosDelAdmin, useGuardarEvento, useLigasDeTienda, usePremiosDelAdmin, useTodasLasTiendas } from '../../api/consultas'
import type { EventoDelAdmin as DelAdmin, Liga, MiembroDeTienda, Premio, TiendaDetalle, TipoEvento } from '../../api/tipos'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { ESPECIALES, TIPOS_EVENTO } from '../../torneo/evento'
import { ALERTA, BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, ENLACE, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { momentoArgentina } from '../../ui/formato'
import { Volver } from '../../ui/Volver'
import { Campo, clase, Premios, Selector } from '../tienda/campos'
import { ABIERTOS, AsiLoVen, CuandoYComo, useCamposEvento } from '../tienda/CamposEvento'
import { Falla } from '../tienda/piezas'
import { CampoJueces, CampoPases, destinoDe, type PasesElegidos } from './CamposDelAdmin'

const LISTA = '/admin/eventos'
/** Como en el back, un tipo; o "LIGA", o uno de los formatos abiertos (que son torneos). */
const LIGA = 'LIGA'
const OFICIALES: TipoEvento[] = ['REGIONAL', 'CLASIFICATORIO', 'NACIONAL', 'WINTER_CUP', 'SUMMER_CUP', 'COPA', 'CONCLAVE']

export function EventoDelAdmin() {
  const id = useIdParam('eventoId')
  const tiendas = useTodasLasTiendas()
  const equipos = useEquipos()
  if (tiendas.isPending || equipos.isPending) return <Cargando />
  if (tiendas.isError || equipos.isError) return <MensajeError error={tiendas.error ?? equipos.error} />
  const datos = { tiendas: tiendas.data, equipos: equipos.data }
  return id === undefined ? <Formulario {...datos} /> : <Existente id={id} {...datos} />
}

interface Datos { tiendas: TiendaDetalle[]; equipos: MiembroDeTienda[] }

function Existente({ id, ...datos }: { id: number } & Datos) {
  const eventos = useEventosDelAdmin()
  const premios = usePremiosDelAdmin(id)
  if (eventos.isPending || premios.isPending) return <Cargando />
  if (eventos.isError || premios.isError) return <MensajeError error={eventos.error ?? premios.error} />
  const v = eventos.data.find((e) => e.id === id && e.estado === 'PROXIMA')
  return v ? <Formulario v={v} premios={premios.data} {...datos} /> : <Vacio titulo="Ese evento ya empezó o no existe" />
}

function nombrePropuesto(tipo: string, dia: string, tienda?: TiendaDetalle) {
  const anio = dia.slice(0, 4)
  if (tipo === 'REGIONAL' || tipo === 'CLASIFICATORIO') return [TIPOS_EVENTO[tipo], tienda?.provincia].filter(Boolean).join(' ')
  if (OFICIALES.includes(tipo as TipoEvento)) return [TIPOS_EVENTO[tipo as TipoEvento], anio].filter(Boolean).join(' ')
  return (tipo === 'TORNEO' ? 'Torneo' : tipo) + (dia ? ` del ${momentoArgentina(`${dia}T12:00:00-03:00`).dia.toLowerCase()}` : '')
}

function Formulario({ v, premios = [], tiendas, equipos }: { v?: DelAdmin; premios?: Premio[] } & Datos) {
  useTitulo(v ? 'Editar evento' : 'Crear evento')
  const navegar = useNavigate()
  const guardar = useGuardarEvento()
  const eventos = useEventosDelAdmin().data ?? []
  const filtrada = (useLocation().state as { tienda?: string } | null)?.tienda
  // una fecha de liga o un repechaje no cambian de tienda ni de tipo
  const fijo = !!v && (v.ligaId !== null || v.tipo === 'REPECHAJE')
  const [tiendaId, setTiendaId] = useState(String(v?.tiendaId ?? filtrada ?? ''))
  const [direccion, setDireccion] = useState(v?.direccion ?? '')
  const [tipo, setTipo] = useState<string>(!v ? 'REGIONAL' : v.ligaId ? LIGA : v.tipo === 'TORNEO' && v.formato && ABIERTOS.includes(v.formato) ? v.formato : v.tipo)
  const [nombre, setNombre] = useState(v?.nombre ?? '')
  const [ligaId, setLigaId] = useState('')
  const [jueces, setJueces] = useState(() => v?.jueces.map((j) => j.usuarioId) ?? [])
  const [pases, setPases] = useState<PasesElegidos>({ destino: v ? v.pasesDestino : 'NACIONAL', extra: v?.pasesExtra ?? 0, motivo: v?.pasesMotivo ?? '' })

  const tienda = tiendas.find((t) => t.id === Number(tiendaId))
  const ligas = (useLigasDeTienda(Number(tiendaId), { enabled: !!tiendaId && tipo === LIGA && !v?.ligaId }).data ?? [])
    .filter((l) => !l.cerrada && !(l.oficial && l.fechas.length >= 8))
  const liga: Liga | undefined = ligas.find((l) => l.id === Number(ligaId)) ?? ligas[0]
  const tipoBack = (tipo === LIGA || ABIERTOS.includes(tipo) ? 'TORNEO' : tipo) as TipoEvento
  const oficial = ESPECIALES.includes(tipoBack)
  const conPases = tipo !== LIGA && tipo !== 'REPECHAJE'

  const campos = useCamposEvento({ v, premios, anotados: v?.anotados ?? 0, tipo, alCrear: { hora: '11:00', cupo: 64, topCut: 8 } })
  const ocupados = tiendaId ? eventos.filter((e) => e.id !== v?.id && e.tiendaId === Number(tiendaId)).flatMap((e) => e.dia ?? []) : []
  const propuesto = nombrePropuesto(tipo, campos.dia, tienda)
  const nombreFinal = tipo === LIGA ? (v?.ligaId ? v.nombre : liga ? `${liga.nombre}, fecha ${liga.fechas.length + 1}` : 'Fecha de liga') : nombre.trim() || propuesto
  const errorTienda = !tiendaId ? 'Elegí qué tienda lo organiza.' : ''
  const errorLiga = tipo === LIGA && !v?.ligaId && !liga ? 'Esa tienda no tiene una liga abierta.' : ''
  const mal = campos.conError || !!errorTienda || !!errorLiga

  const elegirTipo = (nuevo: string) => {
    setTipo(nuevo)
    setPases({ ...pases, destino: destinoDe(nuevo as TipoEvento) })
  }

  const avisoDe = (publicado: boolean) => {
    if (!publicado) return 'Guardado. Todavía no lo ve nadie.'
    const nuevos = oficial ? jueces.filter((id) => !v?.publicado || !v.jueces.some((j) => j.usuarioId === id)).length : 0
    const invita = nuevos ? ` Invitamos a ${nuevos === 1 ? '1 juez' : `${nuevos} jueces`}.` : ''
    if (!v?.publicado) return `Publicado. Se lo asignamos a ${tienda?.nombre ?? v?.tienda} y le avisamos por mail.${invita}`
    return `Cambios guardados.${v.tiendaId === Number(tiendaId) ? '' : ` Ahora lo maneja ${tienda?.nombre} y le avisamos por mail.`}${invita}`
  }

  const enviar = (publicado: boolean) => {
    campos.setIntento(true)
    if (mal) return
    guardar.mutate({
      id: v?.id, liga: tipo === LIGA && !v?.ligaId ? liga?.id : undefined, premios: campos.premios, datos: campos.datos(nombreFinal, publicado),
      admin: {
        tiendaId: Number(tiendaId), direccion: direccion.trim() || null, tipo: tipoBack, jueces: oficial ? jueces : [],
        pases: conPases ? { ...pases, motivo: pases.motivo.trim() || null } : { destino: null, extra: 0, motivo: null },
      },
    }, { onSuccess: () => void navegar(LISTA, { state: { aviso: avisoDe(publicado) } }) })
  }

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col gap-3.5"><Volver to={LISTA} /><h1 className={TITULO}>{v ? 'Editar evento' : 'Crear evento'}</h1></header>
      <div className="flex flex-wrap items-start gap-x-16 gap-y-8">
        <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); enviar(true) }} className="w-full max-w-[560px] flex flex-col gap-5 md:gap-6">
          <Campo etiqueta="Tienda que lo organiza">{(id) => (
            <>
              <Selector id={id} valor={tiendaId} cambiar={setTiendaId} disabled={fijo}>
                <option value="">Elegí una tienda</option>
                {tiendas.filter((t) => t.id === v?.tiendaId || (!t.pausada && !t.convencion)).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
                {v && !tiendas.some((t) => t.id === v.tiendaId) && <option value={v.tiendaId}>{v.tienda}</option>}
              </Selector>
              {campos.intento && errorTienda && <span role="alert" className={ALERTA}>{errorTienda}</span>}
            </>
          )}</Campo>
          <Campo etiqueta="Dirección (solo si no es en la tienda)">{(id) => (
            <input id={id} autoComplete="off" maxLength={200} placeholder={tienda?.direccion ?? ''} value={direccion} onChange={(e) => setDireccion(e.target.value)} className={clase(false)} />
          )}</Campo>
          <Campo etiqueta="Formato">{(id) => (
            <Selector id={id} valor={tipo} cambiar={elegirTipo} disabled={fijo}>
              {OFICIALES.map((t) => <option key={t} value={t}>{TIPOS_EVENTO[t]}</option>)}
              <option value="TORNEO">Torneo</option>
              <option value={LIGA}>Fecha de liga</option>
              {ABIERTOS.map((f) => <option key={f} value={f}>{f}</option>)}
              {tipo === 'REPECHAJE' && <option value="REPECHAJE">Repechaje</option>}
            </Selector>
          )}</Campo>
          {tipo !== LIGA ? (
            <Campo etiqueta="Nombre (opcional)">{(id) => <input id={id} autoComplete="off" maxLength={80} placeholder={propuesto} value={nombre} onChange={(e) => setNombre(e.target.value)} className={clase(false)} />}</Campo>
          ) : (
            <>
              {ligas.length > 1 && <Campo etiqueta="Liga">{(id) => <Selector id={id} valor={String(liga?.id)} cambiar={setLigaId}>{ligas.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</Selector>}</Campo>}
              {errorLiga && tiendaId ? <span role="alert" className={ALERTA}>{errorLiga}</span>
                : <p className="text-[15px] leading-[22px] text-on-surface-variant">{v?.ligaId ? `${v.nombre}.` : liga ? `Va a ser la fecha ${liga.fechas.length + 1} de la ${liga.nombre}.` : 'Elegí primero la tienda.'}</p>}
            </>
          )}
          <CuandoYComo campos={campos} ocupados={ocupados} textoOcupado={`${tienda?.nombre} ya tiene un evento ese día.`} />
          {oficial && <CampoJueces equipos={equipos} tiendaId={tienda?.id} asignados={v?.jueces ?? []} elegidos={jueces} cambiar={setJueces} />}
          {conPases && <CampoPases tipo={tipoBack} pases={pases} anotados={v?.anotados ?? 0} cambiar={setPases} />}
          <Premios renglones={campos.renglones} cambiar={campos.setRenglones} error={campos.intento ? campos.errorPr : ''} />
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-6">
            <button type="submit" disabled={guardar.isPending} className={BOTON_PRINCIPAL}>{v?.publicado ? 'Guardar cambios' : 'Publicar y asignar'}</button>
            {!v?.publicado && <button type="button" disabled={guardar.isPending} onClick={() => enviar(false)} className={ENLACE}>Guardar sin publicar</button>}
          </div>
          {campos.intento && mal && <span role="alert" className={ALERTA}>Revisá lo que está marcado en rojo.</span>}
          <Falla error={guardar.error} />
          {v && <Cancelar evento={v} />}
        </form>
        <AsiLoVen campos={campos} nombre={nombreFinal} donde={direccion.trim() || (tienda?.nombre ?? 'Tienda')} />
      </div>
    </div>
  )
}

function Cancelar({ evento: v }: { evento: DelAdmin }) {
  const navegar = useNavigate()
  const borrar = useBorrarEvento()
  const [seguro, setSeguro] = useState(false)
  if (!seguro) return <button type="button" onClick={() => setSeguro(true)} className={`${BOTON_PELIGRO} md:self-start`}>Cancelar evento</button>
  const aQuien = !v.publicado ? 'Todavía no lo vio nadie.' : !v.anotados ? `Le avisamos a ${v.tienda} por mail.`
    : `${v.anotados === 1 ? 'Hay 1 anotado. Le' : `Hay ${v.anotados} anotados. Les`} avisamos por mail, y también a ${v.tienda}.`
  return (
    <div role="alertdialog" aria-label={`¿Cancelás ${v.nombre}?`} className="flex flex-col gap-3.5 p-4 bg-surface-container-low">
      <p className="text-[15px] leading-[22px]">¿Cancelás {v.nombre}? {aQuien}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={borrar.isPending} onClick={() => borrar.mutate(v.id, { onSuccess: () => void navegar(LISTA, { state: { aviso: `${v.nombre} quedó cancelado.` } }) })}
          className={`${BOTON_PELIGRO} flex-[1_1_120px]`}>Sí, cancelarlo</button>
        <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} flex-[1_1_80px]`}>No</button>
      </div>
      <Falla error={borrar.error} />
    </div>
  )
}
