// Fechas del panel: la lista con ver, premios y borrar.
// La usan el admin (todas las tiendas) y cada tienda (solo las suyas, con la tienda fija).
// El alta y la gestión de una fecha (inscripción, rondas, resultados) llegan en S5 a S7.

import { useState } from 'react'
import { Link } from 'react-router'
import { useBorrarFecha, useBorrarFechaMiTienda, useFechas, useFechasDeMiTienda, useTiendas } from '../../api/consultas'
import type { FechaAdmin, Fecha as FechaPublica } from '../../api/tipos'
import { usePuede, useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { EstadoFecha } from '../../ui/EstadoFecha'
import { diaCorto } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { heraldica } from '../../ui/tiendas'
import { EditorPremios } from './EditorPremios'
import { AvisoResultado, CabeceraAdmin, Confirmar, Tarjeta, type Resultado } from './piezas'
import { NuevaFecha } from './NuevaFecha'

/** Lo que muestra la lista, que es igual para la fecha pública y la del panel. */
type Fecha = Pick<FechaPublica & FechaAdmin, 'id' | 'tiendaId' | 'tienda' | 'semana' | 'dia' | 'estado' | 'cupo'>

/** null en el panel del admin; la tienda del usuario en el panel de una tienda. */
type TiendaFija = { id: number; nombre: string } | null

export function AdminFechas() {
  useTitulo('Admin · Fechas')
  return <PanelFechas tienda={null} />
}

export function TiendaFechas() {
  const tienda = useSesion()?.tienda ?? null
  useTitulo(`${tienda?.nombre ?? 'Tienda'} · Fechas`)
  return <PanelFechas tienda={tienda} />
}

function PanelFechas({ tienda }: { tienda: TiendaFija }) {
  const [resultado, setResultado] = useState<Resultado>(null)
  const manejaFechas = usePuede('FECHAS')

  return (
    <div className="flex flex-col gap-space-lg max-w-6xl">
      <CabeceraAdmin titulo={tienda ? `Fechas de ${tienda.nombre}` : 'Fechas'}
        descripcion={tienda && !manejaFechas
          ? 'Las fechas de la tienda: el día que se juegan llevás la lista, los presentes y las rondas.'
          : tienda
          ? 'Creá tu fecha, compartí el link para anotarse y manejá la lista. Desde acá también se cargan los premios.'
          : 'Las fechas del torneo, de la más reciente a la más vieja. Desde acá se cargan los premios y se borran fechas.'} />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {tienda && manejaFechas && <NuevaFecha />}
      <ListaFechas tienda={tienda} avisar={setResultado} />
    </div>
  )
}

/** Las fechas y las acciones de cada panel: el admin usa /api/admin y una tienda /api/tienda. */
function useOperaciones(tienda: TiendaFija, filtro: number | null = null) {
  const publicas = useFechas(filtro ? { tienda: filtro } : {})
  const propias = useFechasDeMiTienda({ enabled: tienda !== null })
  const borrar = { admin: useBorrarFecha(), tienda: useBorrarFechaMiTienda() }
  return {
    fechas: tienda ? propias : publicas,
    borrar: borrar[tienda ? 'tienda' : 'admin'],
  }
}

function ListaFechas({ tienda, avisar }: { tienda: TiendaFija; avisar: (r: Resultado) => void }) {
  const manejaFechas = usePuede('FECHAS')
  const { data: tiendas = [] } = useTiendas()
  const [filtro, setFiltro] = useState<number | null>(null)
  const { fechas, borrar } = useOperaciones(tienda, filtro)
  const [aBorrar, setABorrar] = useState<Fecha | null>(null)
  const [premiosDe, setPremiosDe] = useState<Fecha | null>(null)
  const lista = fechas.data as Fecha[] | undefined

  /** La fecha anterior (jugada) de la misma tienda: la lista va de la más reciente a la más vieja. */
  const anteriorDe = (f: Fecha) => {
    const i = lista?.indexOf(f) ?? -1
    return lista?.slice(i + 1).find((x) => x.tiendaId === f.tiendaId && x.estado !== 'NO_JUGADA')?.id ?? null
  }

  const confirmarBorrado = () => {
    const f = aBorrar!
    borrar.mutate(f.id, {
      onSuccess: () => {
        setABorrar(null)
        avisar({ tipo: 'ok', texto: <>Borrada la fecha de <strong>{f.tienda}, semana {f.semana}</strong>.</> })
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
    <Tarjeta titulo="Fechas cargadas" icono="event_available" subtitulo="De la más reciente a la más vieja" acciones={filtros}>
      {fechas.isPending ? (
        <Cargando />
      ) : fechas.isError ? (
        <MensajeError error={fechas.error} reintentar={() => void fechas.refetch()} />
      ) : !lista?.length ? (
        <Vacio titulo="Todavía no hay fechas">Las fechas van a aparecer acá a medida que se creen.</Vacio>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-container">
          {lista.map((f) => {
            const t = tiendas.find((x) => x.id === f.tiendaId)
            return (
              <li key={f.id} className="grid grid-cols-[1fr_auto] md:grid-cols-[14rem_6rem_9rem_8rem_auto] items-center gap-x-space-md gap-y-1 py-3">
                <span className="flex items-center gap-2 min-w-0">
                  <LogoTienda regla={t?.regla} className="h-6 w-6" />
                  <span className="font-title-md text-title-md text-on-surface truncate">{f.tienda}</span>
                </span>
                <span className="md:order-last flex items-center gap-1 justify-self-end">
                  {tienda && f.cupo !== null && f.estado === 'PROXIMA' && (
                    <Link to={`/admin/tienda/fechas/${f.id}`} aria-label={`Lista de ${f.tienda} semana ${f.semana}`} title="Anotados y presentes"
                      className="h-9 px-3 flex items-center gap-1 bg-surface-container hover:bg-surface-container-high text-secondary font-label-sm text-label-sm uppercase tracking-wider">
                      <Icono nombre="groups" className="text-[18px]" /> Lista
                    </Link>
                  )}
                  {tienda && f.cupo !== null && f.estado === 'EN_CURSO' && (
                    <Link to={`/admin/tienda/fechas/${f.id}/rondas`} aria-label={`Rondas de ${f.tienda} semana ${f.semana}`} title="Rondas"
                      className="h-9 px-3 flex items-center gap-1 bg-surface-container hover:bg-surface-container-high text-secondary font-label-sm text-label-sm uppercase tracking-wider">
                      <Icono nombre="swap_horiz" className="text-[18px]" /> Rondas
                    </Link>
                  )}
                  {f.estado !== 'NO_JUGADA' && (
                    <Link to={`/fechas/${f.id}`} aria-label={`Ver fecha ${f.tienda} semana ${f.semana}`} title="Ver"
                      className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-surface-container-high text-on-surface-variant">
                      <Icono nombre="visibility" className="text-[18px]" />
                    </Link>
                  )}
                  {manejaFechas && f.estado !== 'NO_JUGADA' && (
                    <button type="button" onClick={() => setPremiosDe(f)}
                      aria-label={`Premios de ${f.tienda} semana ${f.semana}`} title="Premios"
                      className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-surface-container-high text-secondary">
                      <Icono nombre="redeem" className="text-[18px]" />
                    </button>
                  )}
                  {manejaFechas && (
                    <button type="button" onClick={() => setABorrar(f)}
                      aria-label={`Borrar ${f.tienda} semana ${f.semana}`} title="Borrar"
                      className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-error-container/50 text-error">
                      <Icono nombre="delete" className="text-[18px]" />
                    </button>
                  )}
                </span>
                <span className="font-body-md text-body-md text-on-surface-variant">Semana {f.semana}</span>
                <span className="font-body-md text-body-md text-on-surface-variant">{diaCorto(f.dia) || '—'}</span>
                <EstadoFecha estado={f.estado} />
              </li>
            )
          })}
        </ul>
      )}

      {premiosDe && (
        <EditorPremios fecha={premiosDe} anteriorId={anteriorDe(premiosDe)} deTienda={tienda !== null}
          cerrar={() => setPremiosDe(null)} avisar={avisar} />
      )}
      {aBorrar && (
        <Confirmar titulo="¿Borrar esta fecha?" textoConfirmar="Borrar fecha" peligro ocupado={borrar.isPending}
          confirmar={confirmarBorrado} cancelar={() => setABorrar(null)}>
          <p>Se borra la fecha de <strong className="text-on-surface">{aBorrar.tienda}, semana {aBorrar.semana}</strong> con todos sus resultados y partidos. Las tablas se recalculan solas.</p>
          <p>Los jugadores que solo jugaron esa fecha también se borran. No se puede deshacer.</p>
          {tienda && <p>Si la semana ya cerró (las tres tiendas con su fecha terminada), solo la puede borrar el admin.</p>}
        </Confirmar>
      )}
    </Tarjeta>
  )
}
