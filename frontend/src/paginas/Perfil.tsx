// El perfil de otro jugador: sus pases, cómo le fue contra mí, sus ligas y lo que ganó. Cada uno elige en
// Privacidad qué ven los demás. El mío, completo, está en Usuario (/cuenta).

import { Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../api/cliente'
import { useCaraACara, useMiCuenta, usePerfil, useTiendasActivas } from '../api/consultas'
import type { Perfil as DatosPerfil, ResultadoPartido } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { Pases } from '../componentes/Pases'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { CLASE_VOLVER } from '../ui/clases'
import { Cargando, MensajeError } from '../ui/Estados'
import { diaMes, entreMeses } from '../ui/formato'
import { FotoPerfil } from '../ui/FotoPerfil'
import { Icono } from '../ui/Icono'
import { NoEncontrada } from './Errores'

export function Perfil() {
  const id = useIdParam('jugadorId')
  const perfil = usePerfil(id)
  useTitulo(perfil.data?.nombre ?? 'Jugador')

  if (id === undefined || (perfil.error instanceof ApiError && perfil.error.status === 404)) return <NoEncontrada />
  if (perfil.isPending) return <Cargando texto="Cargando el perfil…" />
  if (perfil.isError || !perfil.data) {
    return <section className="contenedor pt-5 pb-8 md:py-space-xl"><MensajeError error={perfil.error} reintentar={() => void perfil.refetch()} /></section>
  }
  // Una cuenta unida a otra muestra el perfil del principal: la URL pasa a ser la suya
  if (perfil.data.id !== id) return <Navigate to={`/jugadores/${perfil.data.id}`} replace />
  return <Contenido perfil={perfil.data} />
}

const TITULO = 'font-headline-md text-[22px] lg:text-[28px] leading-[1.2] font-semibold'

function Contenido({ perfil }: { perfil: DatosPerfil }) {
  const navegar = useNavigate()
  const entroDirecto = useLocation().key === 'default' // no hay a dónde volver
  const { data: tiendas = [] } = useTiendasActivas()
  const miId = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  const suTienda = tiendas.find((t) => t.id === perfil.tiendaId)
  const gano = [
    ...perfil.historial.filter((h) => h.estado === 'TERMINADA' && h.posicion === 1 && !h.deLiga)
      .map((h) => ({ nombre: h.nombre, detalle: [h.tienda, diaMes(h.dia, true)].filter(Boolean).join(', ') })),
    ...perfil.ligas.filter((l) => l.ganada)
      .map((l) => ({ nombre: l.nombre, detalle: [...l.tiendas, entreMeses(l.desde, l.hasta)].filter(Boolean).join(', ') })),
  ]
  return (
    <div className="contenedor pt-5 pb-8 md:py-space-xl">
      <div className="max-w-[820px] flex flex-col gap-7">
        <header className="flex flex-col gap-5">
          <button type="button" onClick={() => void (entroDirecto ? navegar('/buscar') : navegar(-1))} className={CLASE_VOLVER}>
            <Icono nombre="arrow_back" className="text-[18px]" /> Volver
          </button>
          <div className="flex items-center gap-4 lg:gap-6">
            <FotoPerfil foto={perfil.foto} nombre={perfil.nombre} className="w-19 h-19 lg:w-26 lg:h-26 bg-surface-container-high text-primary font-headline-lg text-[42px] lg:text-[57px]" />
            <div className="min-w-0 flex flex-col gap-1">
              <h1 className="font-headline-lg text-[34px] lg:text-[48px] leading-[1.1] font-semibold text-balance text-on-surface">{perfil.nombre}</h1>
              <p className="text-[15px] text-on-surface-variant">{[perfil.provincia, suTienda && `juega en ${suTienda.nombre}`].filter(Boolean).join(', ')}</p>
            </div>
          </div>
          <Pases perfil={perfil} />
        </header>
        {miId != null && miId !== perfil.id && perfil.verRivales && <ContraVos miId={miId} rivalId={perfil.id} />}
        {perfil.ligas.length > 0 && (
          <Lista titulo="Sus ligas" filas={perfil.ligas.map((l) => ({
            nombre: l.nombre, detalle: `${enumerar(l.tiendas)}, ${l.puntos} ${l.puntos === 1 ? 'punto' : 'puntos'}`, posicion: l.posicion }))} />
        )}
        {gano.length > 0 && <Lista titulo="Lo que ganó" filas={gano} />}
      </div>
    </div>
  )
}

/** "Magic Dealers, Antigua y Card Citadel". */
const enumerar = (nombres: string[]) => nombres.join(', ').replace(/, ([^,]+)$/, ' y $1')

/** Con puesto (sus ligas) o con la corona (lo que ganó). */
function Lista({ titulo, filas }: { titulo: string; filas: { nombre: string; detalle: string; posicion?: number }[] }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-3 lg:gap-4">
      <h2 className={TITULO}>{titulo}</h2>
      <ul>
        {filas.map((f, i) => (
          <li key={i} className="flex items-center justify-between gap-4 py-3 border-t border-surface-container-highest">
            <span className="min-w-0">
              <span className="block font-headline-sm text-xl leading-6">{f.nombre}</span>
              <span className="block pt-0.5 text-[13px] leading-[18px] text-on-surface-variant">{f.detalle}</span>
            </span>
            {f.posicion === undefined ? <Icono nombre="crown" relleno className="flex-none text-[20px] text-primary" />
              : <span className={`flex-none font-headline-md text-[26px] leading-none font-semibold lining-nums ${f.posicion === 1 ? 'text-primary' : ''}`}>{f.posicion}.º</span>}
          </li>
        ))}
      </ul>
    </section>
  )
}

function ContraVos({ miId, rivalId }: { miId: number; rivalId: number }) {
  const { data } = useCaraACara(miId, rivalId)
  if (!data) return null
  const cuantos = (r: ResultadoPartido) => data.partidos.filter((p) => p.resultado === r).length
  const [gane, perdi, empate] = [cuantos('VICTORIA'), cuantos('DERROTA'), cuantos('EMPATE')]
  const ultima = data.partidos[0] // vienen del más reciente al más viejo
  return (
    <section aria-label="Contra vos" className="flex flex-col gap-3 p-4 lg:p-5.5 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
      <h2 className={TITULO}>Contra vos</h2>
      {!ultima ? <p className="text-[15px] text-on-surface-variant">Todavía no jugaron entre ustedes.</p> : (
        <div className="flex flex-col gap-1">
          <strong className="font-headline-sm text-xl lg:text-[22px] leading-[1.3] font-semibold text-primary">Le ganaste {gane} {gane === 1 ? 'vez' : 'veces'}, perdiste {perdi}, empataste {empate}</strong>
          <p className="text-sm text-on-surface-variant">La última: {[ultima.nombre, diaMes(ultima.dia)].filter(Boolean).join(', ')}</p>
        </div>
      )}
    </section>
  )
}
