// Eventos del panel: la lista con ver, premios y borrar.
// La usan el admin (todas las tiendas) y cada tienda (solo las suyas, con la tienda fija).
// El alta y la gestión de un evento (inscripción, rondas, resultados) llegan en S5 a S7.

import { useState } from 'react'
import { Link } from 'react-router'
import { useBorrarEvento, useBorrarEventoMiTienda, useEventos, useEventosDeMiTienda, useTiendas } from '../../api/consultas'
import type { EventoAdmin, Evento as EventoPublica } from '../../api/tipos'
import { usePuede, useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { EstadoEvento } from '../../ui/EstadoEvento'
import { diaCorto } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { heraldica } from '../../ui/tiendas'
import { EditorPremios } from './EditorPremios'
import { JuecesDelEvento } from './JuecesDelEvento'
import { AvisoResultado, CabeceraAdmin, Confirmar, Tarjeta, type Resultado } from './piezas'
import { NuevoEvento } from './NuevoEvento'
import { ESPECIALES, etiqueta, TIPOS_EVENTO } from '../../torneo/evento'

/** Lo que muestra la lista, que es igual para el evento pública y la del panel. */
type Evento = Pick<EventoPublica & EventoAdmin, 'id' | 'tiendaId' | 'tienda' | 'semana' | 'tipo' | 'nombre' | 'dia' | 'estado' | 'cupo'>

/** Para los botones: "Antigua semana 2" o el nombre del torneo. */
const quien = (f: Evento) => f.nombre ?? `${f.tienda} semana ${f.semana}`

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
    <div className="flex flex-col gap-space-lg max-w-6xl">
      <CabeceraAdmin titulo={tienda ? `Eventos de ${tienda.nombre}` : 'Eventos'}
        descripcion={tienda && !manejaEventos
          ? 'Los eventos de la tienda: el día que se juegan llevás la lista, los presentes y las rondas.'
          : tienda
          ? 'Creá tu evento, compartí el link para anotarse y manejá la lista. Desde acá también se cargan los premios.'
          : 'Todos los eventos, del más reciente al más viejo. Desde acá armás los especiales, cargás los premios y borrás eventos.'} />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {manejaEventos && <NuevoEvento admin={!tienda} />}
      <ListaEventos tienda={tienda} avisar={setResultado} />
    </div>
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
  const lista = eventos.data as Evento[] | undefined

  /** El evento anterior (jugada) de la misma tienda: la lista va del más reciente al más viejo. */
  const anteriorDe = (f: Evento) => {
    const i = lista?.indexOf(f) ?? -1
    return lista?.slice(i + 1).find((x) => x.tiendaId === f.tiendaId && x.estado !== 'NO_JUGADA')?.id ?? null
  }

  const confirmarBorrado = () => {
    const f = aBorrar!
    borrar.mutate(f.id, {
      onSuccess: () => {
        setABorrar(null)
        avisar({ tipo: 'ok', texto: <>Borrado el evento de <strong>{etiqueta(f)}</strong>.</> })
      },
      onError: (error) => {
        setABorrar(null)
        avisar({ tipo: 'error', error })
      },
    })
  }

  const filtros = tienda ? undefined : (
    <div role="group" aria-label="Filtrar por tienda" className="flex flex-wrap gap-1">
      {[{ id: null, nombre: 'Todas', regla: null }, ...tiendas].map((t) => (
        <button key={t.id ?? 'todas'} type="button" aria-pressed={filtro === t.id} onClick={() => setFiltro(t.id)}
          className={`px-3 py-1 font-label-sm text-label-sm uppercase tracking-widest transition-colors ${
            filtro === t.id ? (t.regla ? heraldica(t.regla).pestanaActiva : 'bg-surface-container-high text-secondary') : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
          }`}>
          {t.nombre}
        </button>
      ))}
    </div>
  )

  return (
    <Tarjeta titulo="Eventos cargados" icono="event_available" subtitulo="Del más reciente al más viejo" acciones={filtros}>
      {eventos.isPending ? (
        <Cargando />
      ) : eventos.isError ? (
        <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
      ) : !lista?.length ? (
        <Vacio titulo="Todavía no hay eventos">Los eventos van a aparecer acá a medida que se creen.</Vacio>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-container">
          {lista.map((f) => {
            const t = tiendas.find((x) => x.id === f.tiendaId)
            // el admin lleva los especiales desde su panel (B6)
            const lleva = tienda ? '/admin/tienda/eventos' : ESPECIALES.includes(f.tipo) ? '/admin/eventos' : null
            return (
              <li key={f.id} className="grid grid-cols-[1fr_auto] md:grid-cols-[14rem_6rem_9rem_8rem_auto] items-center gap-x-space-md gap-y-1 py-3">
                <span className="flex items-center gap-2 min-w-0">
                  <LogoTienda regla={t?.regla} className="h-6 w-6" />
                  <span className="font-title-md text-title-md text-on-surface truncate">{f.tienda}</span>
                </span>
                <span className="md:order-last flex items-center gap-1 justify-self-end">
                  {lleva && f.cupo !== null && f.estado === 'PROXIMA' && (
                    <Link to={`${lleva}/${f.id}`} aria-label={`Lista de ${quien(f)}`} title="Anotados y presentes"
                      className="h-9 px-3 flex items-center gap-1 bg-surface-container hover:bg-surface-container-high text-secondary font-label-sm text-label-sm uppercase tracking-wider">
                      <Icono nombre="groups" className="text-[18px]" /> Lista
                    </Link>
                  )}
                  {lleva && f.cupo !== null && f.estado === 'EN_CURSO' && (
                    <Link to={`${lleva}/${f.id}/rondas`} aria-label={`Rondas de ${quien(f)}`} title="Rondas"
                      className="h-9 px-3 flex items-center gap-1 bg-surface-container hover:bg-surface-container-high text-secondary font-label-sm text-label-sm uppercase tracking-wider">
                      <Icono nombre="swap_horiz" className="text-[18px]" /> Rondas
                    </Link>
                  )}
                  {f.estado !== 'NO_JUGADA' && (
                    <Link to={`/eventos/${f.id}`} aria-label={`Ver evento ${quien(f)}`} title="Ver"
                      className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-surface-container-high text-on-surface-variant">
                      <Icono nombre="visibility" className="text-[18px]" />
                    </Link>
                  )}
                  {manejaEventos && f.estado !== 'NO_JUGADA' && (
                    <button type="button" onClick={() => setPremiosDe(f)}
                      aria-label={`Premios de ${quien(f)}`} title="Premios"
                      className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-surface-container-high text-secondary">
                      <Icono nombre="redeem" className="text-[18px]" />
                    </button>
                  )}
                  {!tienda && f.estado !== 'NO_JUGADA' && f.estado !== 'TERMINADA' && (
                    <button type="button" onClick={() => setJuecesDe(f)}
                      aria-label={`Jueces de ${quien(f)}`} title="Jueces"
                      className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-surface-container-high text-secondary">
                      <Icono nombre="gavel" className="text-[18px]" />
                    </button>
                  )}
                  {manejaEventos && (
                    <button type="button" onClick={() => setABorrar(f)}
                      aria-label={`Borrar ${quien(f)}`} title="Borrar"
                      className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-error-container/50 text-error">
                      <Icono nombre="delete" className="text-[18px]" />
                    </button>
                  )}
                </span>
                <span className="font-body-md text-body-md text-on-surface-variant truncate">{f.nombre ? `${TIPOS_EVENTO[f.tipo]} · ${f.nombre}` : `Semana ${f.semana}`}</span>
                <span className="font-body-md text-body-md text-on-surface-variant">{diaCorto(f.dia) || '—'}</span>
                <EstadoEvento estado={f.estado} />
              </li>
            )
          })}
        </ul>
      )}

      {juecesDe && <JuecesDelEvento id={juecesDe.id} titulo={quien(juecesDe)} cerrar={() => setJuecesDe(null)} />}
      {premiosDe && (
        <EditorPremios evento={premiosDe} anteriorId={anteriorDe(premiosDe)} deTienda={tienda !== null}
          cerrar={() => setPremiosDe(null)} avisar={avisar} />
      )}
      {aBorrar && (
        <Confirmar titulo="¿Borrar este evento?" textoConfirmar="Borrar evento" peligro ocupado={borrar.isPending}
          confirmar={confirmarBorrado} cancelar={() => setABorrar(null)}>
          <p>Se borra el evento de <strong className="text-on-surface">{etiqueta(aBorrar)}</strong> con todos sus resultados y partidos. Las tablas se recalculan solas.</p>
          <p>Los jugadores que solo jugaron ese evento también se borran. No se puede deshacer.</p>
          {tienda && <p>Si la semana ya cerró (las tres tiendas con su evento terminado), solo lo puede borrar el admin.</p>}
        </Confirmar>
      )}
    </Tarjeta>
  )
}
