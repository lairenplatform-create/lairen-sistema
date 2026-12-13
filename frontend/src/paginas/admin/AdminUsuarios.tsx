// Admin → Usuarios: el usuario de cada tienda y sus jueces. Todos entran por el mismo login del panel.
// Cada tienda tiene un solo juez activo (el único juez que puede entrar); si no hay, arbitra la tienda.
// Si se desactiva o se borra al juez activo, hay que elegir quién lo reemplaza.
// Los admins no aparecen: salen de las variables de entorno del back.

import { useState, type FormEvent } from 'react'
import {
  useActivarUsuario, useBorrarUsuario, useCambiarClave, useCrearUsuario, useDesactivarUsuario, useElegirJuez,
  useTiendas, useUsuarios,
} from '../../api/consultas'
import type { Reemplazo, Tienda, UsuarioPanel } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta, type Resultado } from './piezas'

type Avisar = (r: Resultado) => void

export function AdminUsuarios() {
  useTitulo('Admin · Usuarios')
  const [resultado, setResultado] = useState<Resultado>(null)

  return (
    <div className="flex flex-col gap-space-lg max-w-6xl">
      <CabeceraAdmin titulo="Tiendas y jueces"
        descripcion="Cada tienda tiene su usuario y sus jueces. Solo el juez activo de cada tienda puede entrar; si no hay, arbitra la propia tienda. Un usuario desactivado no puede entrar, pero no se borra nada." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-space-lg items-start">
        <div className="lg:col-span-2"><FormCrear avisar={setResultado} /></div>
        <div className="lg:col-span-3"><ListaUsuarios avisar={setResultado} /></div>
      </div>
    </div>
  )
}

function FormCrear({ avisar }: { avisar: Avisar }) {
  const { data: tiendas = [] } = useTiendas()
  const crear = useCrearUsuario()
  const [rol, setRol] = useState<'JUEZ' | 'TIENDA'>('JUEZ')
  const [tiendaId, setTiendaId] = useState('')
  const [nombre, setNombre] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const esJuez = rol === 'JUEZ'

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    avisar(null)
    crear.mutate({ rol, username: username.trim(), password, nombre: esJuez ? nombre.trim() : undefined, tiendaId: Number(tiendaId) }, {
      onSuccess: (u) => {
        avisar({
          tipo: 'ok',
          texto: <>{esJuez ? 'Juez' : 'Usuario de tienda'} <strong>{u.username}</strong> creado para <strong>{u.tienda}</strong>
            {u.juezActivo ? ' y quedó como juez activo' : ''}. Pasale el usuario y la contraseña.</>,
        })
        setNombre('')
        setUsername('')
        setPassword('')
      },
      onError: (error) => avisar({ tipo: 'error', error }),
    })
  }

  return (
    <Tarjeta titulo="Nuevo usuario" icono="person_add">
      <form onSubmit={enviar} className="flex flex-col gap-space-md">
        <Campo etiqueta="Tipo">
          <select value={rol} onChange={(e) => setRol(e.target.value as 'JUEZ' | 'TIENDA')} className={claseCampo()}>
            <option value="JUEZ">Juez</option>
            <option value="TIENDA">Usuario de tienda</option>
          </select>
        </Campo>
        <Campo etiqueta="Tienda" ayuda={esJuez ? undefined : 'Cada tienda tiene un solo usuario de tienda.'}>
          <select value={tiendaId} onChange={(e) => setTiendaId(e.target.value)} required className={claseCampo()}>
            <option value="" disabled>Elegí la tienda…</option>
            {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </Campo>
        {esJuez && (
          <Campo etiqueta="Nombre completo" ayuda="Así lo ven la tienda y los jugadores.">
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} required maxLength={120} autoComplete="off"
              className={claseCampo()} />
          </Campo>
        )}
        <Campo etiqueta="Usuario" ayuda="Letras, números, punto o guion.">
          <input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={50}
            pattern="[A-Za-z0-9._\-]+" autoComplete="off" className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Contraseña" ayuda="Al menos 8 caracteres.">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72}
            autoComplete="new-password" className={claseCampo()} />
        </Campo>
        <BotonPrincipal type="submit" icono="person_add" ocupado={crear.isPending}
          disabled={!tiendaId || username.trim().length < 3 || password.length < 8 || (esJuez && !nombre.trim())}>
          {esJuez ? 'Crear juez' : 'Crear usuario de tienda'}
        </BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

/** Qué se va a hacer con el juez activo, que necesita reemplazo. */
type AccionConReemplazo = { tipo: 'desactivar' | 'borrar'; usuario: UsuarioPanel }

function ListaUsuarios({ avisar }: { avisar: Avisar }) {
  const { data: tiendas = [] } = useTiendas()
  const usuarios = useUsuarios()
  const activar = useActivarUsuario()
  const desactivar = useDesactivarUsuario()
  const borrar = useBorrarUsuario()
  const [aBorrar, setABorrar] = useState<UsuarioPanel | null>(null)
  const [cambiando, setCambiando] = useState<UsuarioPanel | null>(null)
  const [conReemplazo, setConReemplazo] = useState<AccionConReemplazo | null>(null)

  const listo = (texto: React.ReactNode) => ({
    onSuccess: () => avisar({ tipo: 'ok', texto }),
    onError: (error: Error) => avisar({ tipo: 'error', error }),
  })
  const quien = (u: UsuarioPanel) => u.nombre ?? u.username

  const alternarActivo = (u: UsuarioPanel) => {
    avisar(null)
    if (u.activo && u.juezActivo) return setConReemplazo({ tipo: 'desactivar', usuario: u })
    if (u.activo) desactivar.mutate({ id: u.id }, listo(<>Desactivado <strong>{quien(u)}</strong>: ya no puede entrar.</>))
    else activar.mutate(u.id, listo(<>Activado <strong>{quien(u)}</strong>.</>))
  }
  const pedirBorrado = (u: UsuarioPanel) => {
    avisar(null)
    if (u.juezActivo) setConReemplazo({ tipo: 'borrar', usuario: u })
    else setABorrar(u)
  }
  const confirmarBorrado = () => {
    const u = aBorrar!
    borrar.mutate({ id: u.id }, {
      onSuccess: () => { setABorrar(null); avisar({ tipo: 'ok', texto: <>Borrado <strong>{quien(u)}</strong>.</> }) },
      onError: (error) => { setABorrar(null); avisar({ tipo: 'error', error }) },
    })
  }
  const conReemplazoConfirmado = (reemplazo: Reemplazo) => {
    const { tipo, usuario: u } = conReemplazo!
    const fin = {
      onSuccess: () => {
        setConReemplazo(null)
        avisar({ tipo: 'ok', texto: <>{tipo === 'borrar' ? 'Borrado' : 'Desactivado'} <strong>{quien(u)}</strong> y cambiado el juez activo de {u.tienda}.</> })
      },
      onError: (error: Error) => { setConReemplazo(null); avisar({ tipo: 'error', error }) },
    }
    if (tipo === 'borrar') borrar.mutate({ id: u.id, reemplazo }, fin)
    else desactivar.mutate({ id: u.id, reemplazo }, fin)
  }

  return (
    <Tarjeta titulo="Usuarios por tienda" icono="manage_accounts">
      {usuarios.isPending ? (
        <Cargando />
      ) : usuarios.isError ? (
        <MensajeError error={usuarios.error} reintentar={() => void usuarios.refetch()} />
      ) : (
        <div className="flex flex-col gap-space-lg">
          {tiendas.map((t) => (
            <GrupoTienda key={t.id} tienda={t} usuarios={usuarios.data.filter((u) => u.tiendaId === t.id)} avisar={avisar}
              alternarActivo={alternarActivo} cambiarClave={setCambiando} borrar={pedirBorrado} />
          ))}
        </div>
      )}

      {aBorrar && (
        <Confirmar titulo="¿Borrar este usuario?" textoConfirmar="Borrar usuario" peligro ocupado={borrar.isPending}
          confirmar={confirmarBorrado} cancelar={() => setABorrar(null)}>
          <p><strong className="text-on-surface">{quien(aBorrar)}</strong> ({aBorrar.tienda}) deja de poder entrar al panel en el momento.</p>
          <p>Las fechas que cargó quedan como están. Si solo querés que no entre por un tiempo, desactivalo.</p>
        </Confirmar>
      )}
      {conReemplazo && (
        <ElegirReemplazo accion={conReemplazo} companeros={usuarios.data?.filter((u) =>
          u.tiendaId === conReemplazo.usuario.tiendaId && u.rol === 'JUEZ' && u.activo && u.id !== conReemplazo.usuario.id) ?? []}
          ocupado={borrar.isPending || desactivar.isPending}
          confirmar={conReemplazoConfirmado} cancelar={() => setConReemplazo(null)} />
      )}
      {cambiando && <CambiarClave usuario={cambiando} cerrar={() => setCambiando(null)} avisar={avisar} />}
    </Tarjeta>
  )
}

function GrupoTienda({ tienda, usuarios, avisar, alternarActivo, cambiarClave, borrar }: {
  tienda: Tienda
  usuarios: UsuarioPanel[]
  avisar: Avisar
  alternarActivo: (u: UsuarioPanel) => void
  cambiarClave: (u: UsuarioPanel) => void
  borrar: (u: UsuarioPanel) => void
}) {
  const elegir = useElegirJuez()
  const jueces = usuarios.filter((u) => u.rol === 'JUEZ')
  const activo = jueces.find((j) => j.juezActivo)

  const cambiarJuez = (valor: string) => {
    avisar(null)
    const juezId = valor === 'tienda' ? null : Number(valor)
    const nombre = juezId === null ? `${tienda.nombre} (juez de tienda)` : jueces.find((j) => j.id === juezId)?.nombre
    elegir.mutate({ tiendaId: tienda.id, juezId }, {
      onSuccess: () => avisar({ tipo: 'ok', texto: <>En {tienda.nombre} ahora arbitra <strong>{nombre}</strong>.</> }),
      onError: (error) => avisar({ tipo: 'error', error }),
    })
  }

  return (
    <section aria-label={tienda.nombre} className="flex flex-col gap-space-sm">
      <header className="flex flex-wrap items-center justify-between gap-space-sm">
        <span className="flex items-center gap-2">
          <LogoTienda regla={tienda.regla} className="h-7 w-7" />
          <span className="font-title-md text-title-md text-on-surface">{tienda.nombre}</span>
        </span>
        <label className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
          Juez activo
          <select aria-label={`Juez activo de ${tienda.nombre}`} value={activo ? String(activo.id) : 'tienda'}
            onChange={(e) => cambiarJuez(e.target.value)} disabled={elegir.isPending} className={claseCampo('py-1')}>
            <option value="tienda">La tienda (juez de tienda)</option>
            {jueces.filter((j) => j.activo).map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
          </select>
        </label>
      </header>
      {!usuarios.length ? (
        <Vacio titulo="Sin usuarios">Creá su usuario de tienda y sus jueces con el formulario.</Vacio>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-container">
          {usuarios.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center gap-space-sm py-3">
              <Icono nombre={u.rol === 'TIENDA' ? 'storefront' : 'gavel'} className="text-outline" />
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="font-title-md text-title-md text-on-surface truncate">{u.nombre ?? u.username}</span>
                <span className="font-body-sm text-body-sm text-outline">
                  {u.rol === 'TIENDA' ? 'Usuario de tienda' : 'Juez'} · {u.username}
                </span>
              </span>
              {u.juezActivo && <Etiqueta clase="bg-secondary/15 text-secondary">Juez activo</Etiqueta>}
              {!u.activo && <Etiqueta clase="bg-error-container/40 text-error">Desactivado</Etiqueta>}
              <span className="flex items-center gap-1">
                <BotonIcono icono="key" titulo="Cambiar contraseña" etiqueta={`Cambiar la contraseña de ${u.username}`} onClick={() => cambiarClave(u)} />
                <BotonIcono icono={u.activo ? 'block' : 'check_circle'} titulo={u.activo ? 'Desactivar' : 'Activar'}
                  etiqueta={`${u.activo ? 'Desactivar' : 'Activar'} a ${u.username}`} onClick={() => alternarActivo(u)} />
                <BotonIcono icono="delete" titulo="Borrar" etiqueta={`Borrar ${u.username}`} peligro onClick={() => borrar(u)} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Etiqueta({ clase, children }: { clase: string; children: React.ReactNode }) {
  return <span className={`px-2 py-0.5 font-label-sm text-label-sm uppercase tracking-widest ${clase}`}>{children}</span>
}

function BotonIcono({ icono, titulo, etiqueta, onClick, peligro = false }: {
  icono: string; titulo: string; etiqueta: string; onClick: () => void; peligro?: boolean
}) {
  return (
    <button type="button" onClick={onClick} aria-label={etiqueta} title={titulo}
      className={`w-9 h-9 flex items-center justify-center bg-surface-container ${peligro ? 'hover:bg-error-container/50 text-error' : 'hover:bg-surface-container-high text-secondary'}`}>
      <Icono nombre={icono} className="text-[18px]" />
    </button>
  )
}

/** Al desactivar o borrar al juez activo, hay que elegir quién queda: otro juez activo o la tienda. */
function ElegirReemplazo({ accion, companeros, ocupado, confirmar, cancelar }: {
  accion: AccionConReemplazo
  companeros: UsuarioPanel[]
  ocupado: boolean
  confirmar: (r: Reemplazo) => void
  cancelar: () => void
}) {
  const [elegido, setElegido] = useState<string>('')
  const u = accion.usuario
  return (
    <Confirmar titulo="¿Quién queda como juez?" textoConfirmar={accion.tipo === 'borrar' ? 'Borrar y cambiar juez' : 'Desactivar y cambiar juez'}
      peligro={accion.tipo === 'borrar'} ocupado={ocupado || !elegido}
      confirmar={() => confirmar(elegido === 'tienda' ? 'tienda' : Number(elegido))} cancelar={cancelar}>
      <p><strong className="text-on-surface">{u.nombre ?? u.username}</strong> es el juez activo de {u.tienda}. Antes de
        {accion.tipo === 'borrar' ? ' borrarlo' : ' desactivarlo'}, elegí quién arbitra desde ahora.</p>
      <select aria-label="Nuevo juez activo" value={elegido} onChange={(e) => setElegido(e.target.value)} className={claseCampo()}>
        <option value="" disabled>Elegí el reemplazo…</option>
        {companeros.map((j) => <option key={j.id} value={j.id}>{j.nombre}</option>)}
        <option value="tienda">La tienda (juez de tienda)</option>
      </select>
    </Confirmar>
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
