// "Nuevo evento" (B6). En el panel de una tienda: un torneo propio (después se suma a una liga como fecha).
// En el del admin: un especial en cualquier tienda o en una convención (nombre y dirección del lugar).
// Al crearlo queda la página pública /eventos/:id, que es el link para anotarse.

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useCrearEspecial, useCrearTorneo, useTodasLasTiendas } from '../../api/consultas'
import type { TipoEvento } from '../../api/tipos'
import { ESPECIALES, TIPOS_EVENTO } from '../../torneo/evento'
import { CampoTopCut } from './CampoTopCut'
import { CamposDelJuego, type ComoSeJuega } from './CamposDelJuego'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, Campo, Tarjeta } from './piezas'

/** @param admin true en el panel del admin: arma especiales */
export function NuevoEvento({ admin = false }: { admin?: boolean }) {
  const tipos: TipoEvento[] = admin ? ESPECIALES : ['TORNEO']
  const [tipo, setTipo] = useState<TipoEvento>(tipos[0])
  const [nombre, setNombre] = useState('')
  const [tiendaId, setTiendaId] = useState('')
  const [convencion, setConvencion] = useState({ nombre: '', direccion: '' })
  const enConvencion = tiendaId === CONVENCION
  const [inicio, setInicio] = useState('')
  const [cupo, setCupo] = useState('')
  const [topCut, setTopCut] = useState<number | null>(null)
  const [juego, setJuego] = useState<ComoSeJuega>({ mejorDeSuizo: 1, mejorDeTop: 1, formato: '', pideLista: false, listaHasta: null, verMazo: false }) // a 1: regla de Lairen
  const navegar = useNavigate()
  const crear = { TORNEO: useCrearTorneo(), especial: useCrearEspecial() }
  const enCurso = tipo === 'TORNEO' ? crear.TORNEO : crear.especial

  const datos = { inicio, cupo: Number(cupo), topCut, ...juego }
  const listo = (f: { id: number }) => navegar(admin ? `/admin/eventos/${f.id}` : `/admin/tienda/eventos/${f.id}`)
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (tipo === 'TORNEO') crear.TORNEO.mutate({ ...datos, nombre }, { onSuccess: listo })
    else crear.especial.mutate({ ...datos, nombre, tipo, tiendaId: enConvencion ? null : Number(tiendaId), convencion: enConvencion ? convencion : null },
      { onSuccess: listo })
  }

  const comunes = (
    <>
      <Campo etiqueta="Día y hora" ayuda="Hora de Argentina">
        <input type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} className={claseCampo()} />
      </Campo>
      <Campo etiqueta="Cupo" ayuda="Cuántos lugares hay">
        <input type="number" required min={2} max={512} value={cupo} onChange={(e) => setCupo(e.target.value)} className={claseCampo()} />
      </Campo>
      <CampoTopCut valor={topCut} cambiar={setTopCut} />
      <CamposDelJuego valor={juego} cambiar={setJuego} conTop={topCut !== null} />
    </>
  )

  return (
    <Tarjeta titulo={admin ? 'Nuevo especial' : 'Nuevo evento'} icono="event"
      subtitulo={admin ? 'Lo llevan el equipo de la tienda (si es en una) y vos' : 'Después compartís el link para que se anoten'}>
      {tipos.length > 1 && (
        <Campo etiqueta="Tipo">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoEvento)} className={claseCampo()}>
            {tipos.map((t) => <option key={t} value={t}>{TIPOS_EVENTO[t]}</option>)}
          </select>
        </Campo>
      )}
      <form onSubmit={enviar} className="flex flex-col gap-space-md">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
          {admin && <ElegirTienda valor={tiendaId} cambiar={setTiendaId} />}
          {enConvencion && (
            <>
              <Campo etiqueta="Convención" ayuda="El nombre del lugar o del evento">
                <input type="text" required maxLength={60} value={convencion.nombre}
                  onChange={(e) => setConvencion({ ...convencion, nombre: e.target.value })} className={claseCampo()} />
              </Campo>
              <Campo etiqueta="Dirección" ayuda="Opcional">
                <input type="text" maxLength={200} value={convencion.direccion}
                  onChange={(e) => setConvencion({ ...convencion, direccion: e.target.value })} className={claseCampo()} />
              </Campo>
            </>
          )}
          <Campo etiqueta="Nombre" ayuda={`Si lo dejás vacío: "${TIPOS_EVENTO[tipo]} de ${enConvencion ? 'la convención' : 'la tienda'}"`}>
            <input type="text" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} className={claseCampo()} />
          </Campo>
          {comunes}
        </div>
        <AvisoResultado resultado={enCurso.error ? { tipo: 'error', error: enCurso.error } : null} cerrar={() => enCurso.reset()} />
        <BotonPrincipal type="submit" icono="add" ocupado={enCurso.isPending} disabled={!inicio || !cupo || (admin && !tiendaId)}>
          {admin ? 'Crear especial' : 'Crear torneo'}
        </BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

const CONVENCION = 'convencion'

function ElegirTienda({ valor, cambiar }: { valor: string; cambiar: (v: string) => void }) {
  const tiendas = useTodasLasTiendas()
  return (
    <Campo etiqueta="Tienda">
      <select required value={valor} onChange={(e) => cambiar(e.target.value)} className={claseCampo()}>
        <option value="">Elegí una</option>
        {(tiendas.data ?? []).filter((t) => !t.pausada).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        <option value={CONVENCION}>En una convención…</option>
      </select>
    </Campo>
  )
}
