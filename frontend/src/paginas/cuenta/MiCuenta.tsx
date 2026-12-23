// Usuario (/cuenta): mi perfil, con los avisos arriba y la pestaña Mi cuenta. Mis datos, la contraseña,
// las tiendas que sigo, Privacidad, Sumar mi historial y la vitrina se abren como una hoja (/cuenta/datos...).

import { Link, Navigate, useLocation } from 'react-router'
import { useMiCuenta, usePerfil, useTiendasActivas, useTiendasSeguidas } from '../../api/consultas'
import type { Cuenta } from '../../api/tipos'
import { useSalir, useSesion } from '../../api/useSesion'
import { INICIO_PANEL } from '../../layout/panel'
import { SelectorModo } from '../../layout/SelectorModo'
import { useTitulo } from '../../layout/useTitulo'
import { BOTON_SECUNDARIO, filaClara } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { MisArbitrajes } from './MisArbitrajes'
import { MisInvitaciones } from './MisInvitaciones'
import { MiPerfil } from './MiPerfil'
import { Vitrina } from './Vitrina'
import { CambiarClave, MisDatos, Privacidad, SumarHistorial, TiendasQueSigo, type Hoja } from './hojas'
import { AvisoOk, PantallaCuenta } from './piezas'

const HOJAS = {
  datos: { titulo: 'Mis datos', Contenido: MisDatos },
  clave: { titulo: 'Cambiar contraseña', Contenido: CambiarClave },
  privacidad: { titulo: 'Privacidad', Contenido: Privacidad },
  tiendas: { titulo: 'Tiendas que sigo', Contenido: TiendasQueSigo },
  historial: { titulo: 'Sumar mi historial', Contenido: SumarHistorial },
}

function Abierta({ hoja, cuenta }: { hoja: keyof typeof HOJAS; cuenta: Cuenta }) {
  const { Contenido } = HOJAS[hoja]
  return <Contenido cuenta={cuenta} />
}

export function MiCuenta({ hoja }: { hoja?: Hoja }) {
  useTitulo(hoja === 'vitrina' ? 'Mi vitrina' : hoja ? HOJAS[hoja].titulo : 'Mi cuenta')
  const sesion = useSesion()
  const { pathname, state } = useLocation()
  const estado = state as { bienvenida?: boolean; claveCambiada?: boolean } | null
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: pathname }} />
  if (!sesion.modos.jugador) return <Navigate to={INICIO_PANEL[sesion.rol]} replace />
  return <Datos bienvenida={!!estado?.bienvenida} claveCambiada={!!estado?.claveCambiada} hoja={hoja} />
}

function Datos({ bienvenida, claveCambiada, hoja }: { bienvenida: boolean; claveCambiada: boolean; hoja?: Hoja }) {
  const cuenta = useMiCuenta()
  const jugadorId = cuenta.data?.jugadorId ?? undefined
  const perfil = usePerfil(jugadorId)

  const avisos = (
    <>
      {bienvenida && <AvisoOk>¡Listo! Tu email quedó confirmado.</AvisoOk>}
      {claveCambiada && <AvisoOk>Contraseña cambiada. Las otras sesiones se cerraron.</AvisoOk>}
      <MisInvitaciones />
      <MisArbitrajes />
    </>
  )
  // Hasta saber cuál de las dos pantallas va, solo Cargando: si los avisos cambian de lugar, se pierde lo que tocó
  if (cuenta.isPending || (jugadorId !== undefined && perfil.isPending)) return <Cargando />
  if (cuenta.data && perfil.data) {
    const abierta = hoja === 'vitrina' ? <Vitrina perfil={perfil.data} /> : hoja && <Abierta hoja={hoja} cuenta={cuenta.data} />
    return <MiPerfil perfil={perfil.data} avisos={avisos} cuenta={<Opciones />} hoja={abierta} />
  }
  if (hoja && hoja !== 'vitrina' && cuenta.data) return <div className="contenedor pt-5 pb-8 md:py-space-xl"><Abierta hoja={hoja} cuenta={cuenta.data} /></div>
  // Sin perfil (falló, o la cuenta no tiene jugador) los avisos y la cuenta se pueden usar igual
  return (
    <PantallaCuenta titulo="Mi cuenta">
      {avisos}
      {cuenta.isError ? <MensajeError error={cuenta.error} reintentar={() => void cuenta.refetch()} />
        : <>
          {perfil.isError && <MensajeError error={perfil.error} reintentar={() => void perfil.refetch()} />}
          <Opciones />
        </>}
    </PantallaCuenta>
  )
}

/** La pestaña Mi cuenta: el modo, mis datos, las tiendas que sigo, privacidad, sumar mi historial y salir. */
function Opciones() {
  const salir = useSalir()
  const { sigo } = useTiendasSeguidas()
  const { data: tiendas = [] } = useTiendasActivas()
  const seguidas = tiendas.filter((t) => sigo(t.id)).map((t) => t.nombre).join(', ')
  return (
    <div className="flex flex-col gap-5">
      <SelectorModo />
      <div className="flex flex-col gap-1">
        <Fila a="datos" titulo="Mis datos" detalle="Foto, nombre, email y contraseña" />
        <Fila a="tiendas" titulo="Tiendas que sigo" detalle={seguidas || 'Todavía no seguís ninguna'} />
        <Fila a="privacidad" titulo="Privacidad" detalle="Qué ven los demás en tu perfil" />
        <Fila a="historial" titulo="Sumar mi historial" detalle="Si una tienda te anotó antes de tener cuenta" />
      </div>
      <button type="button" onClick={salir} className={`${BOTON_SECUNDARIO} lg:self-start`}>Cerrar sesión</button>
    </div>
  )
}

function Fila({ a, titulo, detalle }: { a: Hoja; titulo: string; detalle: string }) {
  return (
    <Link to={`/cuenta/${a}`} className={`w-full flex items-center gap-3.5 min-h-17 px-4 py-2.5 text-left transition-colors ${filaClara(false)}`}>
      <span className="flex-1 min-w-0">
        <span className="block text-[15px] font-semibold text-on-surface">{titulo}</span>
        <span className="block font-body-sm text-body-sm text-on-surface-variant">{detalle}</span>
      </span>
      <Icono nombre="chevron_right" className="flex-none text-outline" />
    </Link>
  )
}
