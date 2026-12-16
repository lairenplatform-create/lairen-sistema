// "Nuevo evento" (B6). En el panel de una tienda: una fecha de liga (solo las del Torneo Entretienda, en una
// semana que creó el admin) o un torneo propio. En el del admin: un especial en cualquier tienda.
// Al crearlo queda la página pública /eventos/:id, que es el link para anotarse.

import { useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useCrearEspecial, useCrearEventoMiTienda, useCrearTorneo, useSemanasMiTienda, useTodasLasTiendas } from '../../api/consultas'
import type { TipoEvento } from '../../api/tipos'
import { useTiendaEnTorneo } from '../../api/useSesion'
import { ESPECIALES, TIPOS_EVENTO } from '../../torneo/evento'
import { Cargando, MensajeError } from '../../ui/Estados'
import { CampoTopCut } from './CampoTopCut'
import { CamposDelJuego, type ComoSeJuega } from './CamposDelJuego'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, Campo, Tarjeta } from './piezas'

/** @param admin true en el panel del admin: arma especiales */
export function NuevoEvento({ admin = false }: { admin?: boolean }) {
  const enTorneo = useTiendaEnTorneo() && !admin
  const tipos: TipoEvento[] = admin ? ESPECIALES : enTorneo ? ['FECHA_LIGA', 'TORNEO'] : ['TORNEO']
  const [tipo, setTipo] = useState<TipoEvento>(tipos[0])
  const [nombre, setNombre] = useState('')
  const [tiendaId, setTiendaId] = useState('')
  const [inicio, setInicio] = useState('')
  const [cupo, setCupo] = useState('')
  const [topCut, setTopCut] = useState<number | null>(null)
  const [juego, setJuego] = useState<ComoSeJuega>({ mejorDeSuizo: 1, mejorDeTop: 1, formato: '', pideLista: false, listaHasta: null, verMazo: false }) // a 1: regla de Lairen
  const navegar = useNavigate()
  const crear = { FECHA_LIGA: useCrearEventoMiTienda(), TORNEO: useCrearTorneo(), especial: useCrearEspecial() }
  const enCurso = tipo === 'FECHA_LIGA' ? crear.FECHA_LIGA : tipo === 'TORNEO' ? crear.TORNEO : crear.especial

  const datos = { inicio, cupo: Number(cupo), topCut, ...juego }
  const listo = (f: { id: number }) => navegar(admin ? `/admin/eventos/${f.id}` : `/admin/tienda/eventos/${f.id}`)
  const enviar = (semana?: number) => (e: FormEvent) => {
    e.preventDefault()
    if (tipo === 'FECHA_LIGA') crear.FECHA_LIGA.mutate({ semana: semana!, datos }, { onSuccess: listo })
    else if (tipo === 'TORNEO') crear.TORNEO.mutate({ ...datos, nombre }, { onSuccess: listo })
    else crear.especial.mutate({ ...datos, nombre, tipo, tiendaId: Number(tiendaId) }, { onSuccess: listo })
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
      subtitulo={admin ? 'Lo llevan el equipo de la tienda y vos' : 'Después compartís el link para que se anoten'}>
      {tipos.length > 1 && (
        <Campo etiqueta="Tipo">
          <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoEvento)} className={claseCampo()}>
            {tipos.map((t) => <option key={t} value={t}>{TIPOS_EVENTO[t]}</option>)}
          </select>
        </Campo>
      )}
      {tipo === 'FECHA_LIGA' ? (
        <FechaDeLiga enviar={enviar} comunes={comunes} listo={Boolean(inicio && cupo)} crear={crear.FECHA_LIGA} />
      ) : (
        <form onSubmit={enviar()} className="flex flex-col gap-space-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
            {admin && <ElegirTienda valor={tiendaId} cambiar={setTiendaId} />}
            <Campo etiqueta="Nombre" ayuda={`Si lo dejás vacío: "${TIPOS_EVENTO[tipo]} de la tienda"`}>
              <input type="text" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} className={claseCampo()} />
            </Campo>
            {comunes}
          </div>
          <AvisoResultado resultado={enCurso.error ? { tipo: 'error', error: enCurso.error } : null} cerrar={() => enCurso.reset()} />
          <BotonPrincipal type="submit" icono="add" ocupado={enCurso.isPending} disabled={!inicio || !cupo || (admin && !tiendaId)}>
            {admin ? 'Crear especial' : 'Crear torneo'}
          </BotonPrincipal>
        </form>
      )}
    </Tarjeta>
  )
}

/** Una fecha de liga va en una semana libre de las que creó el admin. */
function FechaDeLiga({ enviar, comunes, listo, crear }: {
  enviar: (semana: number) => (e: FormEvent) => void
  comunes: ReactNode
  listo: boolean
  crear: ReturnType<typeof useCrearEventoMiTienda>
}) {
  const semanas = useSemanasMiTienda()
  const libres = (semanas.data ?? []).filter((s) => s.eventoId === null)
  const [semana, setSemana] = useState('')
  const elegida = semana || (libres[0] ? String(libres[0].numero) : '')

  if (semanas.isPending) return <Cargando />
  if (semanas.isError) return <MensajeError error={semanas.error} reintentar={() => void semanas.refetch()} />
  if (libres.length === 0) {
    return (
      <p className="font-body-md text-body-md text-on-surface-variant">
        {semanas.data.length === 0
          ? 'Todavía no hay semanas. El admin las crea; cuando haya una, vas a poder armar tu evento.'
          : 'Ya tenés evento en todas las semanas. Si falta una semana nueva, pedile al admin que la cree.'}
      </p>
    )
  }
  return (
    <form onSubmit={enviar(Number(elegida))} className="flex flex-col gap-space-md">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-space-md">
        <Campo etiqueta="Semana">
          <select value={elegida} onChange={(e) => setSemana(e.target.value)} className={claseCampo()}>
            {libres.map((s) => <option key={s.numero} value={s.numero}>Semana {s.numero}</option>)}
          </select>
        </Campo>
        {comunes}
      </div>
      <AvisoResultado resultado={crear.error ? { tipo: 'error', error: crear.error } : null} cerrar={() => crear.reset()} />
      <BotonPrincipal type="submit" icono="add" ocupado={crear.isPending} disabled={!listo}>Crear evento</BotonPrincipal>
    </form>
  )
}

function ElegirTienda({ valor, cambiar }: { valor: string; cambiar: (v: string) => void }) {
  const tiendas = useTodasLasTiendas()
  return (
    <Campo etiqueta="Tienda">
      <select required value={valor} onChange={(e) => cambiar(e.target.value)} className={claseCampo()}>
        <option value="">Elegí una</option>
        {(tiendas.data ?? []).filter((t) => !t.pausada).map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
      </select>
    </Campo>
  )
}
