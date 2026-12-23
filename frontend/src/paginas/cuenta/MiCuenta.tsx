// Usuario (/cuenta): mi perfil, con los avisos arriba y la pestaña Mi cuenta (datos, contraseña, tiendas que sigo, mi tienda y salir).

import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import {
  useCambiarMiClave, useMiCuenta, useMiMesa, useMiPedidoTienda, useMisInscripciones, usePerfil, useTiendasActivas, useTiendasSeguidas,
} from '../../api/consultas'
import type { Cuenta } from '../../api/tipos'
import { useSalir, useSesion } from '../../api/useSesion'
import { INICIO_PANEL } from '../../layout/panel'
import { SelectorModo } from '../../layout/SelectorModo'
import { useTitulo } from '../../layout/useTitulo'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { ContenidoPerfil } from '../Perfil'
import { MisArbitrajes } from './MisArbitrajes'
import { MisInvitaciones } from './MisInvitaciones'
import { AvisoOk, BotonCuenta, CampoClave, ErrorFormulario, PantallaCuenta } from './piezas'
import { problemaClave } from './validar'



export function MiCuenta() {
  useTitulo('Mi cuenta')
  const sesion = useSesion()
  const estado = useLocation().state as { bienvenida?: boolean; claveCambiada?: boolean } | null
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: '/cuenta' }} />
  if (sesion.rol !== 'JUGADOR') return <Navigate to={INICIO_PANEL[sesion.rol]} replace />
  return <Datos bienvenida={!!estado?.bienvenida} claveCambiada={!!estado?.claveCambiada} />
}

function Datos({ bienvenida, claveCambiada }: { bienvenida: boolean; claveCambiada: boolean }) {
  const cuenta = useMiCuenta()
  const jugadorId = cuenta.data?.jugadorId ?? undefined
  const perfil = usePerfil(jugadorId)

  const avisos = (
    <>
      {bienvenida && <AvisoOk>¡Listo! Tu cuenta quedó confirmada.</AvisoOk>}
      {claveCambiada && <AvisoOk>Contraseña cambiada. Las otras sesiones se cerraron.</AvisoOk>}
      <MisInvitaciones />
      <MisArbitrajes />
      <IrAMiMesa />
    </>
  )
  // Hasta saber cuál de las dos pantallas va, solo Cargando: si los avisos cambian de lugar, se pierde lo que tocó
  if (cuenta.isPending || (jugadorId !== undefined && perfil.isPending)) return <Cargando />
  if (cuenta.data && perfil.data) {
    return <ContenidoPerfil perfil={perfil.data} mio={{ avisos, eventos: <MisEventos />, cuenta: <Opciones cuenta={cuenta.data} /> }} />
  }
  // Sin perfil (falló, o la cuenta no tiene jugador) los avisos y la cuenta se pueden usar igual
  return (
    <PantallaCuenta titulo="Mi cuenta">
      {avisos}
      {cuenta.isError ? <MensajeError error={cuenta.error} reintentar={() => void cuenta.refetch()} />
        : <>
          {perfil.isError && <MensajeError error={perfil.error} reintentar={() => void perfil.refetch()} />}
          <MisEventos />
          <Opciones cuenta={cuenta.data} />
        </>}
    </PantallaCuenta>
  )
}

/** La pestaña Mi cuenta: el modo, mis datos, las tiendas que sigo, mi tienda y salir. */
function Opciones({ cuenta }: { cuenta: Cuenta }) {
  const salir = useSalir()
  const { sigo } = useTiendasSeguidas()
  const { data: tiendas = [] } = useTiendasActivas()
  const seguidas = tiendas.filter((t) => sigo(t.id))
  return (
    <div className="flex flex-col gap-5">
      <SelectorModo />
      <div className="flex flex-col gap-1">
        <Fila titulo="Mis datos" detalle="Nombre, email y contraseña">
          <dl className="border-t border-surface-container-highest text-[15px]">
            <Dato nombre="Nombre">{cuenta.nombre}</Dato>
            <Dato nombre="Usuario">{cuenta.username}</Dato>
            <Dato nombre="Email">{cuenta.email}</Dato>
            <Dato nombre="Entrás con">{[cuenta.tieneClave && 'contraseña', cuenta.conGoogle && 'Google'].filter(Boolean).join(' o ')}</Dato>
          </dl>
          {cuenta.tieneClave ? <CambiarClave /> : (
            <p className="text-[15px] text-on-surface-variant">
              Tu cuenta todavía no tiene contraseña. Si querés entrar también con contraseña, pedila
              con <Link to="/cuenta/olvide" className="text-primary underline hover:text-primary-fixed">Me olvidé la contraseña</Link>.
            </p>
          )}
        </Fila>
        <Fila titulo="Tiendas que sigo" detalle={seguidas.map((t) => t.nombre).join(', ') || 'Todavía no seguís ninguna'}>
          <ul className="flex flex-col text-[15px]">
            {seguidas.map((t) => <li key={t.id}><Link to={`/tiendas/${t.id}`} className="flex items-center min-h-11 text-primary underline hover:text-primary-fixed">{t.nombre}</Link></li>)}
          </ul>
          <Link to="/tiendas" className="self-start text-[15px] text-primary underline hover:text-primary-fixed">Ver todas las tiendas</Link>
        </Fila>
        <MiTienda />
      </div>
      <button type="button" onClick={salir} className={`${BOTON_SECUNDARIO} w-full md:w-auto md:self-start`}>Cerrar sesión</button>
    </div>
  )
}

const FILA = `w-full flex items-center gap-3.5 min-h-17 px-4 py-2.5 text-left transition-colors ${filaClara(false)}`

function TextoFila({ titulo, detalle, icono }: { titulo: string; detalle: string; icono: string }) {
  return (
    <>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-on-surface">{titulo}</span>
        <span className="block font-body-sm text-body-sm text-on-surface-variant">{detalle}</span>
      </span>
      <Icono nombre={icono} className="flex-none text-outline" />
    </>
  )
}

/** Una fila que se abre ahí mismo. */
function Fila({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  const [abierta, setAbierta] = useState(false)
  return (
    <section aria-label={titulo}>
      <button type="button" aria-expanded={abierta} onClick={() => setAbierta(!abierta)} className={FILA}>
        <TextoFila titulo={titulo} detalle={detalle} icono={abierta ? 'expand_less' : 'expand_more'} />
      </button>
      {abierta && <div className="flex flex-col gap-4 px-4 pb-4 bg-surface-container-low">{children}</div>}
    </section>
  )
}

function Dato({ nombre, children }: { nombre: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 min-h-12 border-b border-surface-container-highest">
      <dt className="text-on-surface-variant">{nombre}</dt><dd className="font-semibold text-right break-all">{children}</dd>
    </div>
  )
}

function CambiarClave() {
  const cambiar = useCambiarMiClave()
  const [abierto, setAbierto] = useState(false)
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [intento, setIntento] = useState(false)

  if (!abierto) {
    return (
      <div className="flex flex-col gap-space-sm">
        {cambiar.isSuccess && <AvisoOk>Contraseña cambiada. Las otras sesiones se cerraron.</AvisoOk>}
        <button type="button" onClick={() => { cambiar.reset(); setAbierto(true) }}
          className="self-start text-[15px] text-primary underline hover:text-primary-fixed">
          Cambiar la contraseña
        </button>
      </div>
    )
  }
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (problemaClave(nueva) || !actual) return
    cambiar.mutate({ actual, nueva }, {
      onSuccess: () => {
        setAbierto(false)
        setActual('')
        setNueva('')
        setIntento(false)
      },
    })
  }
  return (
    <form onSubmit={enviar} noValidate aria-label="Cambiar la contraseña" className="flex flex-col gap-space-md border-t border-surface-container pt-space-md">
      <CampoClave etiqueta="Contraseña actual" valor={actual} cambiar={setActual} autoComplete="current-password" />
      <CampoClave etiqueta="Contraseña nueva" valor={nueva} cambiar={setNueva} autoComplete="new-password"
        ayuda="Mínimo 8 caracteres, con letras y números." error={intento ? problemaClave(nueva) ?? undefined : undefined} />
      <ErrorFormulario error={cambiar.error} />
      <div className="flex gap-space-sm">
        <BotonCuenta ocupado={cambiar.isPending}>Guardar</BotonCuenta>
        <button type="button" onClick={() => setAbierto(false)}
          className={BOTON_SECUNDARIO}>Cancelar</button>
      </div>
    </form>
  )
}

/** Si estoy jugando un evento, el acceso a mi mesa (vidas y reportar). */
function IrAMiMesa() {
  const mesa = useMiMesa({ enVivo: false })
  if (!mesa.data) return null
  return (
    <Link to="/mesa" className={BOTON_PRINCIPAL}>
      Estás jugando en {mesa.data.tienda}: ir a mi partida
    </Link>
  )
}

/** El pedido de su tienda (B3), o el link para registrar una. */
function MiTienda() {
  const pedido = useMiPedidoTienda()
  if (pedido.isPending || pedido.isError) return null
  const p = pedido.data
  const [titulo, detalle] = !p || p.estado === 'APROBADO' ? ['¿Tenés una tienda? Registrala', 'Para crear eventos y ligas']
    : p.estado === 'PENDIENTE' ? [`Tu tienda ${p.nombre}`, 'Esperando que la apruebe un admin']
    : [`Tu tienda ${p.nombre}`, 'Un admin pidió cambios']
  return <Link to="/tiendas/registrar" className={FILA}><TextoFila titulo={titulo} detalle={detalle} icono="chevron_right" /></Link>
}

/** Los eventos que vienen en los que estoy anotado. */
function MisEventos() {
  const mias = useMisInscripciones()
  if (!mias.data?.length) return null
  return (
    <section aria-label="Mis eventos" className="flex flex-col gap-space-xs">
      <h2 className="font-headline-sm text-2xl font-semibold">Mis próximos eventos</h2>
      <ul className="flex flex-col gap-1">
        {mias.data.map(({ evento, lugarEspera }) => {
          const m = evento.inicio ? momentoArgentina(evento.inicio) : null
          return (
            <li key={evento.id}>
              <Link to={`/eventos/${evento.id}`} className={`flex flex-wrap items-center gap-x-2 min-h-13 px-4 text-[15px] ${filaClara(false)}`}>
                <Icono nombre={lugarEspera ? 'hourglass_top' : 'event_available'} className="text-[18px] text-secondary" />
                {evento.tienda} · {m ? `${m.dia} ${m.evento} ${m.hora} hs` : evento.nombre}
                {lugarEspera && <span className="text-outline">(en espera, #{lugarEspera})</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
