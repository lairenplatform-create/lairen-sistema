// Panel de la tienda → Eventos → "Nuevo evento": semana (de las que creó el admin), día y hora, cupo
// y top cut.
// Al crearla queda la página pública /eventos/:id, que es el link para anotarse.

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useCrearEventoMiTienda, useSemanasMiTienda } from '../../api/consultas'
import { Cargando, MensajeError } from '../../ui/Estados'
import { CampoTopCut } from './CampoTopCut'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, Campo, Tarjeta } from './piezas'

export function NuevoEvento() {
  const semanas = useSemanasMiTienda()
  const crear = useCrearEventoMiTienda()
  const navegar = useNavigate()
  const libres = (semanas.data ?? []).filter((s) => s.eventoId === null)
  const [semana, setSemana] = useState('')
  const [inicio, setInicio] = useState('')
  const [cupo, setCupo] = useState('')
  const [topCut, setTopCut] = useState<number | null>(null)
  const elegida = semana || (libres[0] ? String(libres[0].numero) : '')

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate({ semana: Number(elegida), datos: { inicio, cupo: Number(cupo), topCut } }, {
      onSuccess: (f) => navegar(`/admin/tienda/eventos/${f.id}`),
    })
  }

  return (
    <Tarjeta titulo="Nuevo evento" icono="event" subtitulo="Después compartís el link para que se anoten">
      {semanas.isPending ? <Cargando /> : semanas.isError ? (
        <MensajeError error={semanas.error} reintentar={() => void semanas.refetch()} />
      ) : libres.length === 0 ? (
        <p className="font-body-md text-body-md text-on-surface-variant">
          {semanas.data!.length === 0
            ? 'Todavía no hay semanas. El admin las crea; cuando haya una, vas a poder armar tu evento.'
            : 'Ya tenés evento en todas las semanas. Si falta una semana nueva, pedile al admin que la cree.'}
        </p>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-space-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
            <Campo etiqueta="Semana">
              <select value={elegida} onChange={(e) => setSemana(e.target.value)} className={claseCampo()}>
                {libres.map((s) => <option key={s.numero} value={s.numero}>Semana {s.numero}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Día y hora" ayuda="Hora de Argentina">
              <input type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} className={claseCampo()} />
            </Campo>
            <Campo etiqueta="Cupo" ayuda="Cuántos lugares hay">
              <input type="number" required min={2} max={512} value={cupo} onChange={(e) => setCupo(e.target.value)} className={claseCampo()} />
            </Campo>
            <CampoTopCut valor={topCut} cambiar={setTopCut} />
          </div>
          <AvisoResultado resultado={crear.error ? { tipo: 'error', error: crear.error } : null} cerrar={() => crear.reset()} />
          <BotonPrincipal type="submit" icono="add" ocupado={crear.isPending} disabled={!inicio || !cupo}>Crear evento</BotonPrincipal>
        </form>
      )}
    </Tarjeta>
  )
}
