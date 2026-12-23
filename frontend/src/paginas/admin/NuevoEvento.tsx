// El admin crea un especial (B6) en cualquier tienda o en una convención (nombre y dirección del lugar).
// Al crearlo queda la página pública /eventos/:id, que es el link para anotarse.

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useCrearEspecial, useTodasLasTiendas } from '../../api/consultas'
import type { TipoEvento } from '../../api/tipos'
import { momentoArgentina } from '../../ui/formato'
import { Volver } from '../../ui/Volver'
import { ESPECIALES, TIPOS_EVENTO } from '../../torneo/evento'
import { useTitulo } from '../../layout/useTitulo'
import { CampoTopCut } from './CampoTopCut'
import { CamposDelJuego, type ComoSeJuega } from './CamposDelJuego'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo } from './piezas'

export function NuevoEvento() {
  useTitulo('Crear especial')
  const [tipo, setTipo] = useState<TipoEvento>(ESPECIALES[0])
  const [nombre, setNombre] = useState('')
  const [tiendaId, setTiendaId] = useState('')
  const [convencion, setConvencion] = useState({ nombre: '', direccion: '' })
  const enConvencion = tiendaId === CONVENCION
  const [inicio, setInicio] = useState('')
  const [cupo, setCupo] = useState('')
  const [topCut, setTopCut] = useState<number | null>(null)
  const [juego, setJuego] = useState<ComoSeJuega>({ mejorDeSuizo: 1, mejorDeTop: 1, formato: 'Construido', pideLista: false, listaHasta: null, verMazo: false }) // a 1: regla de Lairen
  const navegar = useNavigate()
  const crear = useCrearEspecial()

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    crear.mutate({ inicio, cupo: Number(cupo), topCut, ...juego, publicado: true, nombre, tipo, tiendaId: enConvencion ? null : Number(tiendaId), convencion: enConvencion ? convencion : null },
      { onSuccess: (f) => navegar(`/admin/eventos/${f.id}`) })
  }

  const tiendas = useTodasLasTiendas()
  const porDefecto = `${TIPOS_EVENTO[tipo]} de ${enConvencion ? 'la convención' : 'la tienda'}`
  const lugar = enConvencion ? convencion.nombre : tiendas.data?.find((t) => t.id === Number(tiendaId))?.nombre
  return (
    <div className="flex flex-col gap-space-md">
      <Volver to=".." />
      <CabeceraAdmin titulo="Crear especial" descripcion="Lo llevan el equipo de la tienda (si es en una) y vos." />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,580px)_minmax(0,1fr)] gap-space-xl lg:gap-16 items-start">
        <section aria-label="Nuevo especial">
          <form onSubmit={enviar} className="flex flex-col gap-space-lg">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-5 items-start">
              <Campo etiqueta="Tipo">
                <select value={tipo} onChange={(e) => setTipo(e.target.value as TipoEvento)} className={claseCampo()}>
                  {ESPECIALES.map((t) => <option key={t} value={t}>{TIPOS_EVENTO[t]}</option>)}
                </select>
              </Campo>
              <ElegirTienda valor={tiendaId} cambiar={setTiendaId} />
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
              <div className="sm:col-span-2">
                <Campo etiqueta="Nombre" ayuda={`Si lo dejás vacío: "${porDefecto}"`}>
                  <input type="text" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} className={claseCampo()} />
                </Campo>
              </div>
              <Campo etiqueta="Día y hora" ayuda="Hora de Argentina">
                <input type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} className={claseCampo()} />
              </Campo>
              <Campo etiqueta="Cupo" ayuda="Cuántos lugares hay">
                <input type="number" required min={2} max={512} value={cupo} onChange={(e) => setCupo(e.target.value)} className={claseCampo()} />
              </Campo>
              <CampoTopCut valor={topCut} cambiar={setTopCut} />
              <CamposDelJuego valor={juego} cambiar={setJuego} conTop={topCut !== null} />
            </div>
            <AvisoResultado resultado={crear.error ? { tipo: 'error', error: crear.error } : null} cerrar={() => crear.reset()} />
            <BotonPrincipal type="submit" ocupado={crear.isPending} disabled={!inicio || !cupo || !tiendaId}>
              Crear especial
            </BotonPrincipal>
          </form>
        </section>
        <VistaPrevia nombre={nombre || porDefecto} inicio={inicio} detalles={[
          lugar, cupo && `${cupo} lugares`, juego.mejorDeSuizo === 1 ? 'a 1 partida' : 'al mejor de 3', topCut && `top ${topCut}`,
        ].filter(Boolean).join(', ')} pideMazo={juego.pideLista} />
      </div>
    </div>
  )
}

/** Cómo va a salir en la lista de eventos, mientras se completa. */
function VistaPrevia({ nombre, inicio, detalles, pideMazo }: { nombre: string; inicio: string; detalles: string; pideMazo: boolean }) {
  const m = inicio ? momentoArgentina(`${inicio}:00-03:00`) : null
  return (
    <aside aria-label="Así lo ven los jugadores" className="flex flex-col gap-3">
      <p className="text-[15px] text-primary-fixed">Así lo ven los jugadores</p>
      <div className="flex items-center gap-4 p-4 md:p-5 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
        <span className="flex-none w-[70px] h-[92px] flex flex-col items-center justify-center rounded-t-full border-[1.5px] border-primary bg-surface-container-lowest font-body-sm text-body-sm leading-4 text-on-surface-variant">
          {m ? <>{m.semana}<span className="font-headline-md text-[28px] leading-8 text-on-surface lining-nums">{m.numero}</span>{m.mes}</> : 'Día'}
        </span>
        <span className="min-w-0">
          <span className="block font-headline-sm text-2xl font-semibold text-on-surface break-words">{nombre}</span>
          <span className="block font-body-sm text-body-sm text-on-surface-variant">{[detalles, m && `${m.hora} hs`].filter(Boolean).join(', ')}</span>
          {pideMazo && <span className="block font-body-sm text-body-sm font-semibold text-primary-fixed">Pide mazo</span>}
        </span>
      </div>
    </aside>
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
