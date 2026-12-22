// Admin → Equipos: quiénes manejan cada tienda, con su rol (dueño, organizador o juez). Todos los del equipo
// pueden entrar. El admin suma gente invitándola, a cualquier tienda (B2). Las cuentas sin mail que se
// crearon antes las sigue manejando él (clave, activar, borrar); las de jugador se manejan solas.
// El modo admin no se toca acá: lo deciden las variables de entorno del back (ADMINS).

import { useState } from 'react'
import {
  useActivarUsuario, useBorrarUsuario, useCambiarClave, useCancelarInvitacionComoAdmin, useDesactivarUsuario,
  useInvitaciones, useInvitarComoAdmin, useTodasLasTiendas, useUsuarios,
} from '../../api/consultas'
import { ROLES } from '../../api/permisos'
import type { InvitacionEquipo, TiendaDetalle, UsuarioPanel } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { urlLogo } from '../../ui/tiendas'
import { claseCampo } from './estilos'
import { Avatar, FormInvitar, ListaInvitaciones, TextoInvitada } from './Invitaciones'
import { AvisoResultado, CabeceraAdmin, Confirmar, type Resultado } from './piezas'

type Avisar = (r: Resultado) => void

export function AdminUsuarios() {
  useTitulo('Admin · Equipos')
  const [resultado, setResultado] = useState<Resultado>(null)

  return (
    <div className="flex flex-col gap-space-lg">
      <CabeceraAdmin titulo="Equipos de las tiendas"
        descripcion="Quiénes manejan cada tienda y con qué rol. Una cuenta desactivada no puede entrar, pero no se borra nada." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-space-lg lg:gap-10 items-start">
        <ListaUsuarios avisar={setResultado} />
        <Invitar avisar={setResultado} />
      </div>
    </div>
  )
}

function Invitar({ avisar }: { avisar: Avisar }) {
  const { data: tiendas = [] } = useTodasLasTiendas()
  const invitar = useInvitarComoAdmin()
  return (
    <FormInvitar tiendas={tiendas} enviando={invitar.isPending} enviar={({ tiendaId, ...datos }, limpiar) => {
      avisar(null)
      invitar.mutate({ ...datos, tiendaId: tiendaId! }, {
        onSuccess: (i) => { limpiar(); avisar({ tipo: 'ok', texto: <TextoInvitada i={i} /> }) },
        onError: (error) => avisar({ tipo: 'error', error }),
      })
    }} />
  )
}

function ListaUsuarios({ avisar }: { avisar: Avisar }) {
  const { data: tiendas = [] } = useTodasLasTiendas()
  const usuarios = useUsuarios()
  const { data: invitaciones = [] } = useInvitaciones()
  const cancelarInvitacion = useCancelarInvitacionComoAdmin()
  const activar = useActivarUsuario()
  const desactivar = useDesactivarUsuario()
  const borrar = useBorrarUsuario()
  const [aBorrar, setABorrar] = useState<UsuarioPanel | null>(null)
  const [cambiando, setCambiando] = useState<UsuarioPanel | null>(null)

  const listo = (texto: React.ReactNode) => ({
    onSuccess: () => avisar({ tipo: 'ok', texto }),
    onError: (error: Error) => avisar({ tipo: 'error', error }),
  })
  const quien = (u: UsuarioPanel) => u.nombre ?? u.username

  const alternarActivo = (u: UsuarioPanel) => {
    avisar(null)
    if (u.activo) desactivar.mutate(u.id, listo(<>Desactivado <strong>{quien(u)}</strong>: ya no puede entrar.</>))
    else activar.mutate(u.id, listo(<>Activado <strong>{quien(u)}</strong>.</>))
  }
  const pedirBorrado = (u: UsuarioPanel) => {
    avisar(null)
    setABorrar(u)
  }
  const cancelar = (i: InvitacionEquipo) => {
    avisar(null)
    cancelarInvitacion.mutate(i.id, listo(<>Cancelada la invitación de <strong>{i.nombre ?? i.username}</strong>.</>))
  }
  const confirmarBorrado = () => {
    const u = aBorrar!
    borrar.mutate(u.id, {
      onSuccess: () => { setABorrar(null); avisar({ tipo: 'ok', texto: <>Borrado <strong>{quien(u)}</strong>.</> }) },
      onError: (error) => { setABorrar(null); avisar({ tipo: 'error', error }) },
    })
  }
  return (
    <section aria-label="Equipos por tienda" className="min-w-0">
      {usuarios.isPending ? (
        <Cargando />
      ) : usuarios.isError ? (
        <MensajeError error={usuarios.error} reintentar={() => void usuarios.refetch()} />
      ) : (
        <div className="flex flex-col gap-space-lg">
          {tiendas.map((t) => (
            <GrupoTienda key={t.id} tienda={t} usuarios={usuarios.data.filter((u) => u.tiendaId === t.id)}
              invitaciones={invitaciones.filter((i) => i.tiendaId === t.id)} cancelar={cancelar}
              alternarActivo={alternarActivo} cambiarClave={setCambiando} borrar={pedirBorrado} />
          ))}
        </div>
      )}

      {aBorrar && (
        <Confirmar titulo="¿Borrar este usuario?" textoConfirmar="Borrar usuario" peligro ocupado={borrar.isPending}
          confirmar={confirmarBorrado} cancelar={() => setABorrar(null)}>
          <p><strong className="text-on-surface">{quien(aBorrar)}</strong> ({aBorrar.tienda}) deja de poder entrar al panel en el momento.</p>
          <p>Los eventos que cargó quedan como están. Si solo querés que no entre por un tiempo, desactivalo.</p>
        </Confirmar>
      )}
      {cambiando && <CambiarClave usuario={cambiando} cerrar={() => setCambiando(null)} avisar={avisar} />}
    </section>
  )
}

function GrupoTienda({ tienda, usuarios, invitaciones, cancelar, alternarActivo, cambiarClave, borrar }: {
  tienda: TiendaDetalle
  usuarios: UsuarioPanel[]
  invitaciones: InvitacionEquipo[]
  cancelar: (i: InvitacionEquipo) => void
  alternarActivo: (u: UsuarioPanel) => void
  cambiarClave: (u: UsuarioPanel) => void
  borrar: (u: UsuarioPanel) => void
}) {
  return (
    <section aria-label={tienda.nombre} className="flex flex-col gap-space-sm">
      <header className="flex flex-wrap items-center justify-between gap-space-sm">
        <span className="flex items-center gap-2">
          <LogoTienda regla={tienda.regla} subido={urlLogo(tienda)} className="h-10 w-10" />
          <span className="font-headline-sm text-2xl font-semibold text-on-surface">{tienda.nombre}</span>
        </span>
      </header>
      {!usuarios.length ? (
        <Vacio titulo="Sin equipo">Invitá a su dueño con el formulario.</Vacio>
      ) : (
        <ul aria-label={`Equipo de ${tienda.nombre}`} className="flex flex-col gap-1">
          {usuarios.map((u) => (
            <li key={`${u.id}-${u.tiendaId}`} className="flex flex-wrap items-center gap-3 px-4 py-3 bg-surface-container-low">
              <Avatar nombre={u.nombre ?? u.username} />
              <span className="flex-1 min-w-36 flex flex-col">
                <span className="text-[15px] font-semibold text-on-surface truncate">{u.nombre ?? u.username}</span>
                <span className="font-body-sm text-body-sm text-outline">
                  {ROLES[u.rol].nombre} · {u.username}{u.deEquipo ? '' : ' · cuenta de jugador'}
                </span>
              </span>
              {!u.activo && <Etiqueta clase="text-error">Desactivado</Etiqueta>}
              {u.deEquipo && <span className="flex items-center gap-1">
                <BotonIcono icono="key" titulo="Cambiar contraseña" etiqueta={`Cambiar la contraseña de ${u.username}`} onClick={() => cambiarClave(u)} />
                <BotonIcono icono={u.activo ? 'block' : 'check_circle'} titulo={u.activo ? 'Desactivar' : 'Activar'}
                  etiqueta={`${u.activo ? 'Desactivar' : 'Activar'} a ${u.username}`} onClick={() => alternarActivo(u)} />
                <BotonIcono icono="delete" titulo="Borrar" etiqueta={`Borrar ${u.username}`} peligro onClick={() => borrar(u)} />
              </span>}
            </li>
          ))}
        </ul>
      )}
      <ListaInvitaciones invitaciones={invitaciones} cancelar={cancelar} />
    </section>
  )
}

function Etiqueta({ clase, children }: { clase: string; children: React.ReactNode }) {
  return <span className={`font-body-sm text-body-sm font-semibold ${clase}`}>{children}</span>
}

function BotonIcono({ icono, titulo, etiqueta, onClick, peligro = false }: {
  icono: string; titulo: string; etiqueta: string; onClick: () => void; peligro?: boolean
}) {
  return (
    <button type="button" onClick={onClick} aria-label={etiqueta} title={titulo}
      className={`w-11 h-11 grid place-items-center ${peligro ? 'hover:bg-error-container/40 text-error' : 'hover:bg-surface-container-highest text-on-surface-variant'}`}>
      <Icono nombre={icono} className="text-[18px]" />
    </button>
  )
}

function CambiarClave({ usuario, cerrar, avisar }: { usuario: UsuarioPanel; cerrar: () => void; avisar: Avisar }) {
  const cambiar = useCambiarClave()
  const [clave, setClave] = useState('')
  const guardar = () => {
    cambiar.mutate({ id: usuario.id, password: clave }, {
      onSuccess: () => {
        cerrar()
        avisar({ tipo: 'ok', texto: <>Contraseña de <strong>{usuario.username}</strong> cambiada. Sus sesiones abiertas se cerraron.</> })
      },
      onError: (error) => {
        cerrar()
        avisar({ tipo: 'error', error })
      },
    })
  }
  return (
    <Confirmar titulo="Cambiar contraseña" textoConfirmar="Guardar" ocupado={cambiar.isPending || clave.length < 8}
      confirmar={guardar} cancelar={cerrar}>
      <p>Nueva contraseña para <strong className="text-on-surface">{usuario.username}</strong> ({usuario.tienda}):</p>
      <input type="password" aria-label="Nueva contraseña" value={clave} onChange={(e) => setClave(e.target.value)} minLength={8}
        autoComplete="new-password" className={claseCampo()} />
      <span className="font-body-sm text-body-sm text-outline">Al menos 8 caracteres.</span>
    </Confirmar>
  )
}
