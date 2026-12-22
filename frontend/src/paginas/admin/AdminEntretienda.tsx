// Admin → Entretienda (B19): cada Entretienda es una tabla general que suma las ligas que elige el admin, por
// semana de calendario y descartando la peor fecha de cada semana cerrada. El inicio muestra el último creado.

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useCambioEntretienda, useEntretiendas, useLigasAprobadas } from '../../api/consultas'
import type { Entretienda } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Volver } from '../../ui/Volver'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { ErrorFormulario } from '../cuenta/piezas'
import { botonChico, claseCampo } from './estilos'
import { BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta } from './piezas'

type Datos = { nombre: string; ligas: number[] }

export function AdminEntretienda() {
  useTitulo('Admin · Entretienda')
  const todos = useEntretiendas()
  const cambiar = useCambioEntretienda()
  return (
    <div className="flex flex-col gap-space-lg">
      <Volver to="/admin/eventos" />
      <CabeceraAdmin titulo="Entretienda"
        descripcion="Cada uno suma las ligas que elijas, por semana (lunes a domingo): al cerrar la semana se descarta la peor fecha de cada jugador. El inicio muestra el último que creaste." />
      <Tarjeta titulo="Nuevo Entretienda">
        <FormEntretienda nombreForm="Nuevo Entretienda" texto="Crear" inicial={{ nombre: '', ligas: [] }} ocupado={cambiar.isPending}
          error={cambiar.error} enviar={(datos, listo) => cambiar.mutate({ crear: datos }, { onSuccess: listo })} />
      </Tarjeta>
      {todos.isPending ? <Cargando /> : todos.isError
        ? <MensajeError error={todos.error} reintentar={() => void todos.refetch()} />
        : todos.data.length === 0 ? <Vacio titulo="Todavía no hay ningún Entretienda" />
        : todos.data.map((e, i) => <Existente key={e.id} entretienda={e} actual={i === 0} />)}
    </div>
  )
}

function Existente({ entretienda, actual }: { entretienda: Entretienda; actual: boolean }) {
  const cambiar = useCambioEntretienda()
  const [editando, setEditando] = useState(false)
  const [borrando, setBorrando] = useState(false)
  return (
    <Tarjeta titulo={entretienda.nombre} subtitulo={actual ? 'El que muestra el inicio' : undefined}
      acciones={<span className="flex flex-wrap gap-1">
        <Link to={`/entretienda/${entretienda.id}`} className={botonChico}>Ver tabla</Link>
        <button type="button" className={botonChico} aria-label={`Editar ${entretienda.nombre}`} onClick={() => setEditando(!editando)}>Editar</button>
        <button type="button" className={botonChico} aria-label={`Borrar ${entretienda.nombre}`} onClick={() => setBorrando(true)}>Borrar</button>
      </span>}>
      <ul aria-label={`Ligas de ${entretienda.nombre}`} className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest text-[15px]">
        {entretienda.ligas.map((l) => <li key={l.id} className="py-1.5 text-on-surface">{l.nombre}<span className="text-outline"> · {l.tienda}</span></li>)}
      </ul>
      {editando && (
        <FormEntretienda nombreForm={`Editar ${entretienda.nombre}`} texto="Guardar" ocupado={cambiar.isPending} error={cambiar.error}
          inicial={{ nombre: entretienda.nombre, ligas: entretienda.ligas.map((l) => l.id) }}
          enviar={(datos) => cambiar.mutate({ editar: entretienda.id, datos }, { onSuccess: () => setEditando(false) })} />
      )}
      {borrando && (
        <Confirmar titulo={`¿Borrar ${entretienda.nombre}?`} textoConfirmar="Borrar" peligro ocupado={cambiar.isPending}
          confirmar={() => cambiar.mutate({ borrar: entretienda.id }, { onSettled: () => setBorrando(false) })} cancelar={() => setBorrando(false)}>
          <p>Se borra su tabla general. Las ligas y sus fechas no se tocan.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}

function FormEntretienda({ nombreForm, texto, inicial, ocupado, error, enviar }: {
  nombreForm: string
  texto: string
  inicial: Datos
  ocupado: boolean
  error: Error | null
  enviar: (datos: Datos, listo: () => void) => void
}) {
  const ligas = useLigasAprobadas()
  const [datos, setDatos] = useState(inicial)
  const alternar = (id: number) =>
    setDatos({ ...datos, ligas: datos.ligas.includes(id) ? datos.ligas.filter((x) => x !== id) : [...datos.ligas, id] })
  const mandar = (e: FormEvent) => {
    e.preventDefault()
    enviar(datos, () => setDatos(inicial))
  }
  return (
    <form aria-label={nombreForm} onSubmit={mandar} className="flex flex-col gap-space-md">
      <Campo etiqueta="Nombre">
        <input required maxLength={80} value={datos.nombre} onChange={(e) => setDatos({ ...datos, nombre: e.target.value })}
          placeholder="Temporada II" className={claseCampo()} />
      </Campo>
      <fieldset className="flex flex-col text-[15px] text-on-surface">
        <legend className="text-sm font-semibold mb-1">Ligas que suma</legend>
        {ligas.isPending ? <Cargando /> : ligas.isError ? <MensajeError error={ligas.error} reintentar={() => void ligas.refetch()} />
          : ligas.data.length === 0 ? <p className="text-outline">Todavía no hay ligas aprobadas.</p>
          : ligas.data.map((l) => (
            <label key={l.id} className="flex items-center gap-2.5 min-h-11">
              <input type="checkbox" className="w-5 h-5 accent-primary" checked={datos.ligas.includes(l.id)} onChange={() => alternar(l.id)} />
              {l.nombre}<span className="text-outline">· {l.tienda}</span>
            </label>
          ))}
      </fieldset>
      {error && <ErrorFormulario error={error} />}
      <BotonPrincipal type="submit" ocupado={ocupado} disabled={datos.ligas.length === 0}>{texto}</BotonPrincipal>
    </form>
  )
}
