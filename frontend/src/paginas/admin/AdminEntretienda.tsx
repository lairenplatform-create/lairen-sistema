// Admin → Torneos Entretienda (B19): cada uno es una tabla general que suma las ligas que elige el admin.

import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useCambioEntretienda, useEntretiendas, useLigasAprobadas, useTodasLasTiendas } from '../../api/consultas'
import type { Entretienda } from '../../api/tipos'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { ALERTA, AVISO, BOTON_PRINCIPAL, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Volver } from '../../ui/Volver'
import { Campo, clase } from '../tienda/campos'
import { Falla } from '../tienda/piezas'
import { Fila, Lista } from './lista'

const LISTA = '/admin/entretienda'
const TEXTO = 'text-[15px] leading-[22px] text-on-surface-variant'

export function AdminEntretienda() {
  useTitulo('Torneos Entretienda')
  const todos = useEntretiendas()
  const aviso = (useLocation().state as { aviso?: string } | null)?.aviso
  return (
    <div className="max-w-[820px] flex flex-col gap-4.5 md:gap-6">
      <div className="flex flex-col gap-3.5">
        <Volver to="/admin/eventos" />
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4.5">
          <h1 className={TITULO}>Torneos Entretienda</h1>
          <Link to="nuevo" className={BOTON_PRINCIPAL}>Crear torneo</Link>
        </div>
      </div>
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      <p className={TEXTO}>Son torneos casuales: suman lo que cada jugador hace en las ligas que elijas, como una tabla general. No dan pases; los pases los dan las ligas.</p>
      {todos.isPending ? <Cargando /> : todos.isError ? <MensajeError error={todos.error} reintentar={() => void todos.refetch()} /> : (
        <Lista etiqueta="Torneos Entretienda">
          {todos.data.map((e) => <Fila key={e.id} a={`${e.id}`} titulo={e.nombre} detalle={`${e.ligas.length === 1 ? '1 liga' : `${e.ligas.length} ligas`}: ${e.ligas.map((l) => l.nombre).join(', ')}`} />)}
        </Lista>
      )}
    </div>
  )
}

/** Crear uno (/nuevo) o cambiarlo (/:entretiendaId). */
export function EditarEntretienda() {
  const id = useIdParam('entretiendaId')
  const todos = useEntretiendas()
  if (id === undefined) return <Formulario />
  if (todos.isPending) return <Cargando />
  if (todos.isError) return <MensajeError error={todos.error} reintentar={() => void todos.refetch()} />
  const viejo = todos.data.find((e) => e.id === id)
  return viejo ? <Formulario viejo={viejo} /> : <Vacio titulo="No existe ese torneo" />
}

function Formulario({ viejo }: { viejo?: Entretienda }) {
  useTitulo(viejo ? 'Editar torneo' : 'Crear torneo')
  const navegar = useNavigate()
  const guardar = useCambioEntretienda()
  const ligas = useLigasAprobadas()
  const tiendas = useTodasLasTiendas().data ?? []
  const [nombre, setNombre] = useState(viejo?.nombre ?? '')
  const [elegidas, setElegidas] = useState(viejo?.ligas.map((l) => l.id) ?? [])
  const [intento, setIntento] = useState(false)
  const faltan = elegidas.length < 2
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (!nombre.trim() || faltan) return
    const datos = { nombre: nombre.trim(), ligas: elegidas }
    guardar.mutate(viejo ? { editar: viejo.id, datos } : { crear: datos },
      { onSuccess: () => void navegar(LISTA, { state: { aviso: viejo ? 'Cambios guardados.' : `Listo. ${datos.nombre} ya se ve en Ligas.` } }) })
  }
  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col gap-3.5"><Volver to={LISTA} /><h1 className={TITULO}>{viejo ? 'Editar torneo' : 'Crear torneo Entretienda'}</h1></header>
      <form noValidate onSubmit={enviar} className="max-w-[560px] flex flex-col gap-5 md:gap-6">
        <Campo etiqueta="Nombre">{(id) => (
          <>
            <input id={id} autoComplete="off" maxLength={80} placeholder="Ej.: Torneo Entretienda 2027" value={nombre} onChange={(e) => setNombre(e.target.value)} className={clase(intento && !nombre.trim())} />
            {intento && !nombre.trim() && <span role="alert" className={ALERTA}>Escribí el nombre.</span>}
          </>
        )}</Campo>
        <fieldset className="min-w-0 flex flex-col gap-2">
          <legend className="pb-1 text-sm font-semibold">Ligas que suman</legend>
          <span role="status" className="text-sm text-on-surface-variant">{!elegidas.length ? 'Ninguna elegida' : elegidas.length === 1 ? '1 liga elegida' : `${elegidas.length} ligas elegidas`}</span>
          {ligas.isPending ? <Cargando /> : ligas.isError ? <MensajeError error={ligas.error} reintentar={() => void ligas.refetch()} />
            : !ligas.data.length ? <p className={TEXTO}>Todavía no hay ligas aprobadas.</p> : (
              <div className="flex flex-col gap-1">
                {ligas.data.map((l) => {
                  const marcada = elegidas.includes(l.id)
                  return (
                    <label key={l.id} className={`flex items-center gap-3.5 min-h-19 px-3.5 py-2 cursor-pointer ${marcada ? 'bg-dorado-oscuro' : 'bg-surface-container-low'}`}>
                      <input type="checkbox" checked={marcada} onChange={() => setElegidas(marcada ? elegidas.filter((x) => x !== l.id) : [...elegidas, l.id])} className="flex-none w-5.5 h-5.5 accent-primary" />
                      <span className="min-w-0">
                        <span className="block text-base leading-[22px] font-semibold">{l.nombre}</span>
                        <span className="block text-sm leading-[19px] text-on-surface-variant">{[l.tienda, tiendas.find((t) => t.id === l.tiendaId)?.provincia].filter(Boolean).join(', ')}</span>
                      </span>
                    </label>
                  )
                })}
              </div>
            )}
          {intento && faltan && <span role="alert" className={ALERTA}>Elegí al menos 2 ligas.</span>}
        </fieldset>
        <p className={TEXTO}>Cada jugador suma los puntos que hace en esas ligas. Se ve en Ligas, como un torneo más.</p>
        <button type="submit" disabled={guardar.isPending} className={`${BOTON_PRINCIPAL} md:self-start`}>{viejo ? 'Guardar cambios' : 'Crear torneo'}</button>
        <Falla error={guardar.error} />
      </form>
    </div>
  )
}
