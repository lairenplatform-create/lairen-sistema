// Eventos del panel: los próximos y los anteriores, con ver, premios y borrar. Tocar uno es llevarlo.
// La usan el admin (todas las tiendas) y cada tienda (solo las suyas, con la tienda fija).

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useBorrarEvento, useBorrarEventoMiTienda, useEventos, useEventosDeMiTienda, useTiendas } from '../../api/consultas'
import type { EventoAdmin, Evento as EventoPublica } from '../../api/tipos'
import { usePuede, useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { BOTON_PRINCIPAL, filaClara } from '../../ui/clases'
import { Chip, Pestanas } from '../../ui/filtros'
import { momentoArgentina } from '../../ui/formato'
import { DiaEvento } from '../../componentes/FilaEvento'
import { Icono } from '../../ui/Icono'
import { MisArbitrajes } from '../cuenta/MisArbitrajes'
import { EditorPremios } from './EditorPremios'
import { JuecesDelEvento } from './JuecesDelEvento'
import { AvisoResultado, CabeceraAdmin, Confirmar, type Resultado } from './piezas'
import { ESPECIALES, porJugar, TIPOS_EVENTO } from '../../torneo/evento'

/** Lo que muestra la lista, que es igual para el evento pública y la del panel. */
type Evento = Pick<EventoPublica & EventoAdmin, 'id' | 'tiendaId' | 'tienda' | 'tipo' | 'nombre' | 'dia' | 'estado' | 'cupo' | 'inicio'>


const ICONO = 'w-11 h-11 grid place-items-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-highest'

/** null en el panel del admin; la tienda del usuario en el panel de una tienda. */
type TiendaFija = { id: number; nombre: string } | null

export function AdminEventos() {
  useTitulo('Admin · Eventos')
  return <PanelEventos tienda={null} />
}

export function TiendaEventos() {
  const tienda = useSesion()?.tienda ?? null
  useTitulo(`${tienda?.nombre ?? 'Tienda'} · Eventos`)
  return <PanelEventos tienda={tienda} />
}

function PanelEventos({ tienda }: { tienda: TiendaFija }) {
  const [resultado, setResultado] = useState<Resultado>(null)
  const manejaEventos = usePuede('EVENTOS')

  return (
    <div className="flex flex-col gap-space-lg">
      <CabeceraAdmin titulo={manejaEventos ? 'Eventos' : 'Mis eventos'}
        descripcion={manejaEventos ? undefined : 'El día que se juegan llevás la lista, los presentes y las rondas.'}
        acciones={manejaEventos && <Link to="nuevo" className={BOTON_PRINCIPAL}>Crear evento</Link>} />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {!manejaEventos && <MisArbitrajes />}
      {!tienda && (
        <nav aria-label="Más de los eventos" className="flex flex-col gap-1">
          <Atajo to="/admin/entretienda"><strong>Entretienda</strong>, la tabla general de varias ligas</Atajo>
          <Atajo to="/clasificados"><strong>Clasificados</strong> al Nacional y al Cónclave, para bajar en Excel</Atajo>
        </nav>
      )}
      <ListaEventos tienda={tienda} avisar={setResultado} />
    </div>
  )
}

function Atajo({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="flex items-center justify-between gap-3 min-h-13 px-4 bg-gradient-to-r from-secondary-container to-surface-container-low text-[15px] text-on-surface hover:brightness-125">
      <span>{children}</span><Icono nombre="chevron_right" className="text-primary" />
    </Link>
  )
}

/** Los eventos y las acciones de cada panel: el admin usa /api/admin y una tienda /api/tienda. */
function useOperaciones(tienda: TiendaFija, filtro: number | null = null) {
  const publicas = useEventos(filtro ? { tienda: filtro } : {})
  const propias = useEventosDeMiTienda({ enabled: tienda !== null })
  const borrar = { admin: useBorrarEvento(), tienda: useBorrarEventoMiTienda() }
  return {
    eventos: tienda ? propias : publicas,
    borrar: borrar[tienda ? 'tienda' : 'admin'],
  }
}

function ListaEventos({ tienda, avisar }: { tienda: TiendaFija; avisar: (r: Resultado) => void }) {
  const manejaEventos = usePuede('EVENTOS')
  const { data: tiendas = [] } = useTiendas()
  const [filtro, setFiltro] = useState<number | null>(null)
  const { eventos, borrar } = useOperaciones(tienda, filtro)
  const [aBorrar, setABorrar] = useState<Evento | null>(null)
  const [premiosDe, setPremiosDe] = useState<Evento | null>(null)
  const [juecesDe, setJuecesDe] = useState<Evento | null>(null)
  const [ver, setVer] = useState<'proximos' | 'anteriores'>('proximos')
  const lista = eventos.data as Evento[] | undefined
  const aLaVista = lista && (ver === 'proximos' ? porJugar(lista) : lista.filter((e) => e.estado === 'TERMINADA'))

  /** El evento anterior (jugada) de la misma tienda: la lista va del más reciente al más viejo. */
  const anteriorDe = (f: Evento) => {
    const i = lista?.indexOf(f) ?? -1
    return lista?.slice(i + 1).find((x) => x.tiendaId === f.tiendaId)?.id ?? null
  }

  const confirmarBorrado = () => {
    const f = aBorrar!
    borrar.mutate(f.id, {
      onSuccess: () => {
        setABorrar(null)
        avisar({ tipo: 'ok', texto: <>Borrado el evento de <strong>{f.nombre}</strong>.</> })
      },
      onError: (error) => {
        setABorrar(null)
        avisar({ tipo: 'error', error })
      },
    })
  }

  return (
    <section aria-label="Eventos cargados" className="flex flex-col gap-space-md">
      <Pestanas etiqueta="Qué eventos" valor={ver} elegir={setVer}
        opciones={[{ valor: 'proximos', texto: 'Próximos' }, { valor: 'anteriores', texto: 'Anteriores' }]} />
      {!tienda && (
        <div role="group" aria-label="Filtrar por tienda" className="flex flex-wrap gap-2">
          <Chip activo={filtro === null} elegir={() => setFiltro(null)}>Todas</Chip>
          {tiendas.map((t) => <Chip key={t.id} activo={filtro === t.id} elegir={() => setFiltro(t.id)}>{t.nombre}</Chip>)}
        </div>
      )}
      {eventos.isPending ? (
        <Cargando />
      ) : eventos.isError ? (
        <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
      ) : !aLaVista?.length ? (
        <Vacio titulo={ver === 'proximos' ? 'No hay eventos por jugar' : 'Todavía no terminó ningún evento'} />
      ) : (
        <ul className="flex flex-col gap-1">
          {aLaVista.map((f) => {
            // el admin lleva los especiales desde su panel (B6)
            const lleva = f.cupo === null ? null : tienda ? '/admin/tienda/eventos' : ESPECIALES.includes(f.tipo) ? '/admin/eventos' : null
            const [adonde, que] = !lleva || f.estado === 'TERMINADA' ? [`/eventos/${f.id}`, 'Ver evento']
              : f.estado === 'EN_CURSO' ? [`${lleva}/${f.id}/rondas`, 'Rondas de'] : [`${lleva}/${f.id}`, 'Lista de']
            return (
              <li key={f.id} className={`flex flex-wrap items-center justify-end gap-x-4 transition-colors ${filaClara(f.estado === 'EN_CURSO')}`}>
                <Link to={adonde} aria-label={`${que} ${f.nombre}`} className="flex-1 min-w-64 flex items-center gap-4 md:gap-5.5 p-4 md:px-5">
                  <DiaEvento inicio={f.inicio} dia={f.dia} />
                  <span className="flex-1 min-w-0">
                    <span className="block font-headline-sm text-headline-sm text-on-surface">{f.nombre}</span>
                    <span className="block font-body-sm text-body-sm text-on-surface-variant">
                      {[!tienda && f.tienda, f.inicio && `${momentoArgentina(f.inicio).hora} hs`, TIPOS_EVENTO[f.tipo], f.cupo !== null && `${f.cupo} lugares`].filter(Boolean).join(', ')}
                    </span>
                    {f.estado === 'EN_CURSO' && <span className="block font-body-sm text-body-sm font-semibold text-primary">Se juega ahora</span>}
                  </span>
                </Link>
                <span className="flex items-center gap-1 pb-4 md:pb-0 pr-4">
                  {que !== 'Ver evento' && (
                    <Link to={`/eventos/${f.id}`} aria-label={`Ver evento ${f.nombre}`} title="Ver la página pública" className={ICONO}>
                      <Icono nombre="visibility" className="text-[20px]" />
                    </Link>
                  )}
                  {manejaEventos && (
                    <button type="button" onClick={() => setPremiosDe(f)} aria-label={`Premios de ${f.nombre}`} title="Premios" className={ICONO}>
                      <Icono nombre="redeem" className="text-[20px]" />
                    </button>
                  )}
                  {!tienda && f.estado !== 'TERMINADA' && (
                    <button type="button" onClick={() => setJuecesDe(f)} aria-label={`Jueces de ${f.nombre}`} title="Jueces" className={ICONO}>
                      <Icono nombre="gavel" className="text-[20px]" />
                    </button>
                  )}
                  {manejaEventos && (
                    <button type="button" onClick={() => setABorrar(f)} aria-label={`Borrar ${f.nombre}`} title="Borrar" className={`${ICONO} hover:text-error`}>
                      <Icono nombre="delete" className="text-[20px]" />
                    </button>
                  )}
                </span>
              </li>
            )
          })}
        </ul>
      )}

      {juecesDe && <JuecesDelEvento id={juecesDe.id} titulo={juecesDe.nombre} cerrar={() => setJuecesDe(null)} />}
      {premiosDe && (
        <EditorPremios evento={premiosDe} anteriorId={anteriorDe(premiosDe)} deTienda={tienda !== null}
          cerrar={() => setPremiosDe(null)} avisar={avisar} />
      )}
      {aBorrar && (
        <Confirmar titulo="¿Borrar este evento?" textoConfirmar="Borrar evento" peligro ocupado={borrar.isPending}
          confirmar={confirmarBorrado} cancelar={() => setABorrar(null)}>
          <p>Se borra el evento de <strong className="text-on-surface">{aBorrar.nombre}</strong> con todos sus resultados y partidos. Las tablas se recalculan solas.</p>
          <p>Los jugadores que solo jugaron ese evento también se borran. No se puede deshacer.</p>
        </Confirmar>
      )}
    </section>
  )
}
