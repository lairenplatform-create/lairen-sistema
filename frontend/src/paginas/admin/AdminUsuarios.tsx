// Admin → Equipos: quiénes manejan cada tienda, con su rol (dueño, organizador o juez). Todos los del equipo
// pueden entrar. El admin puede crear cuentas con usuario y contraseña para un equipo; esas las maneja él
// (clave, activar, borrar). Las cuentas de jugador que están en un equipo se manejan solas.
// El modo admin no se toca acá: lo deciden las variables de entorno del back (ADMINS).

import { useState, type FormEvent } from 'react'
import {
  useActivarUsuario, useBorrarUsuario, useCambiarClave, useCrearUsuario, useDesactivarUsuario, useTiendas, useUsuarios,
} from '../../api/consultas'
import type { RolTienda, Tienda, UsuarioPanel } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta, type Resultado } from './piezas'

type Avisar = (r: Resultado) => void

/** Cómo se llama cada rol del equipo, y qué puede hacer. */
const ROLES: Record<RolTienda, { nombre: string; icono: string; hace: string }> = {
  DUENO: { nombre: 'Dueño', icono: 'storefront', hace: 'Hace todo y maneja el equipo.' },
  ORGANIZADOR: { nombre: 'Organizador', icono: 'event_note', hace: 'Crea eventos y carga resultados. No maneja el equipo.' },
  JUEZ: { nombre: 'Juez', icono: 'gavel', hace: 'Maneja el tiempo y corrige resultados.' },
}

export function AdminUsuarios() {
  useTitulo('Admin · Equipos')
  const [resultado, setResultado] = useState<Resultado>(null)

  return (
    <div className="flex flex-col gap-space-lg max-w-6xl">
      <CabeceraAdmin titulo="Equipos de las tiendas"
        descripcion="Quiénes manejan cada tienda y con qué rol. Todos los del equipo pueden entrar. Una cuenta desactivada no puede entrar, pero no se borra nada." />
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
  const [rol, setRol] = useState<RolTienda>('JUEZ')
  const [tiendaId, setTiendaId] = useState('')
  const [nombre, setNombre] = useState('')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    avisar(null)
    crear.mutate({ rol, username: username.trim(), password, nombre: nombre.trim() || undefined, tiendaId: Number(tiendaId) }, {
      onSuccess: (u) => {
        avisar({
          tipo: 'ok',
          texto: <>Cuenta <strong>{u.username}</strong> creada en el equipo de <strong>{u.tienda}</strong> como
            {' '}{ROLES[u.rol].nombre.toLowerCase()}. Pasale el usuario y la contraseña.</>,
        })
        setNombre('')
        setUsername('')
        setPassword('')
      },
      onError: (error) => avisar({ tipo: 'error', error }),
    })
  }

  return (
    <Tarjeta titulo="Nueva cuenta de equipo" icono="person_add">
      <form onSubmit={enviar} className="flex flex-col gap-space-md">
        <Campo etiqueta="Rol" ayuda={ROLES[rol].hace}>
          <select value={rol} onChange={(e) => setRol(e.target.value as RolTienda)} className={claseCampo()}>
            {(Object.keys(ROLES) as RolTienda[]).map((r) => <option key={r} value={r}>{ROLES[r].nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Tienda">
          <select value={tiendaId} onChange={(e) => setTiendaId(e.target.value)} required className={claseCampo()}>
            <option value="" disabled>Elegí la tienda…</option>
            {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Nombre completo" ayuda="Opcional. Así lo ven la tienda y los jugadores.">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={120} autoComplete="off"
            className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Usuario" ayuda="Letras, números, punto o guion.">
          <input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={50}
            pattern="[A-Za-z0-9._\-]+" autoComplete="off" className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Contraseña" ayuda="Al menos 8 caracteres.">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72}
            autoComplete="new-password" className={claseCampo()} />
        </Campo>
        <BotonPrincipal type="submit" icono="person_add" ocupado={crear.isPending}
          disabled={!tiendaId || username.trim().length < 3 || password.length < 8}>
          Crear cuenta
        </BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

function ListaUsuarios({ avisar }: { avisar: Avisar }) {
  const { data: tiendas = [] } = useTiendas()
  const usuarios = useUsuarios()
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
  const confirmarBorrado = () => {
    const u = aBorrar!
    borrar.mutate(u.id, {
      onSuccess: () => { setABorrar(null); avisar({ tipo: 'ok', texto: <>Borrado <strong>{quien(u)}</strong>.</> }) },
      onError: (error) => { setABorrar(null); avisar({ tipo: 'error', error }) },
    })
  }
  return (
    <Tarjeta titulo="Equipos por tienda" icono="manage_accounts">
      {usuarios.isPending ? (
        <Cargando />
      ) : usuarios.isError ? (
        <MensajeError error={usuarios.error} reintentar={() => void usuarios.refetch()} />
      ) : (
        <div className="flex flex-col gap-space-lg">
          {tiendas.map((t) => (
            <GrupoTienda key={t.id} tienda={t} usuarios={usuarios.data.filter((u) => u.tiendaId === t.id)}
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
      {cambiando && <CambiarClave usuario={cambiando} cerrar={() => setCambiando(null)} avisar={avisar} />}
    </Tarjeta>
  )
}

function GrupoTienda({ tienda, usuarios, alternarActivo, cambiarClave, borrar }: {
  tienda: Tienda
  usuarios: UsuarioPanel[]
  alternarActivo: (u: UsuarioPanel) => void
  cambiarClave: (u: UsuarioPanel) => void
  borrar: (u: UsuarioPanel) => void
}) {
  return (
    <section aria-label={tienda.nombre} className="flex flex-col gap-space-sm">
      <header className="flex flex-wrap items-center justify-between gap-space-sm">
        <span className="flex items-center gap-2">
          <LogoTienda regla={tienda.regla} className="h-7 w-7" />
          <span className="font-title-md text-title-md text-on-surface">{tienda.nombre}</span>
        </span>
      </header>
      {!usuarios.length ? (
        <Vacio titulo="Sin equipo">Creá la cuenta de su dueño con el formulario.</Vacio>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-container">
          {usuarios.map((u) => (
            <li key={`${u.id}-${u.tiendaId}`} className="flex flex-wrap items-center gap-space-sm py-3">
              <Icono nombre={ROLES[u.rol].icono} className="text-outline" />
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="font-title-md text-title-md text-on-surface truncate">{u.nombre ?? u.username}</span>
                <span className="font-body-sm text-body-sm text-outline">
                  {ROLES[u.rol].nombre} · {u.username}{u.deEquipo ? '' : ' · cuenta de jugador'}
                </span>
              </span>
              {!u.activo && <Etiqueta clase="bg-error-container/40 text-error">Desactivado</Etiqueta>}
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
