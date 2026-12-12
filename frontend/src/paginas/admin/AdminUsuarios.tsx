// Admin → Usuarios: los usuarios de las tiendas. Cada uno entra por el mismo login y solo maneja las
// fechas de su tienda. Los admins no aparecen: salen de las variables de entorno del back.

import { useState, type FormEvent } from 'react'
import { useBorrarUsuario, useCambiarClave, useCrearUsuario, useTiendas, useUsuarios } from '../../api/consultas'
import type { UsuarioTienda } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta, type Resultado } from './piezas'

export function AdminUsuarios() {
  useTitulo('Admin · Usuarios')
  const [resultado, setResultado] = useState<Resultado>(null)

  return (
    <div className="flex flex-col gap-space-lg max-w-5xl">
      <CabeceraAdmin titulo="Usuarios de tienda"
        descripcion="Cada tienda puede tener su usuario para manejar sus propias fechas, marcar las que no se jugaron y ver sus estadísticas. Entran por el mismo login del panel." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-space-lg items-start">
        <div className="lg:col-span-2"><FormCrear avisar={setResultado} /></div>
        <div className="lg:col-span-3"><ListaUsuarios avisar={setResultado} /></div>
      </div>
    </div>
  )
}

function FormCrear({ avisar }: { avisar: (r: Resultado) => void }) {
  const { data: tiendas = [] } = useTiendas()
  const crear = useCrearUsuario()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [tiendaId, setTiendaId] = useState('')

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    avisar(null)
    crear.mutate({ username: username.trim(), password, tiendaId: Number(tiendaId) }, {
      onSuccess: (u) => {
        avisar({ tipo: 'ok', texto: <>Usuario <strong>{u.username}</strong> creado para <strong>{u.tienda}</strong>. Pasale el usuario y la contraseña.</> })
        setUsername('')
        setPassword('')
      },
      onError: (error) => avisar({ tipo: 'error', error }),
    })
  }

  return (
    <Tarjeta titulo="Nuevo usuario" icono="person_add">
      <form onSubmit={enviar} className="flex flex-col gap-space-md">
        <Campo etiqueta="Tienda">
          <select value={tiendaId} onChange={(e) => setTiendaId(e.target.value)} required className={claseCampo()}>
            <option value="" disabled>Elegí la tienda…</option>
            {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Usuario" ayuda="Letras, números, punto o guion. Por ejemplo: antigua">
          <input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={3} maxLength={50}
            pattern="[A-Za-z0-9._\-]+" autoComplete="off" className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Contraseña" ayuda="Al menos 8 caracteres.">
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} maxLength={72}
            autoComplete="new-password" className={claseCampo()} />
        </Campo>
        <BotonPrincipal type="submit" icono="person_add" ocupado={crear.isPending}
          disabled={!tiendaId || username.trim().length < 3 || password.length < 8}>
          Crear usuario
        </BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

function ListaUsuarios({ avisar }: { avisar: (r: Resultado) => void }) {
  const { data: tiendas = [] } = useTiendas()
  const usuarios = useUsuarios()
  const borrar = useBorrarUsuario()
  const [aBorrar, setABorrar] = useState<UsuarioTienda | null>(null)
  const [cambiando, setCambiando] = useState<UsuarioTienda | null>(null)

  const confirmarBorrado = () => {
    const u = aBorrar!
    borrar.mutate(u.id, {
      onSuccess: () => {
        setABorrar(null)
        avisar({ tipo: 'ok', texto: <>Borrado el usuario <strong>{u.username}</strong>.</> })
      },
      onError: (error) => {
        setABorrar(null)
        avisar({ tipo: 'error', error })
      },
    })
  }

  return (
    <Tarjeta titulo="Usuarios de las tiendas" icono="manage_accounts">
      {usuarios.isPending ? (
        <Cargando />
      ) : usuarios.isError ? (
        <MensajeError error={usuarios.error} reintentar={() => void usuarios.refetch()} />
      ) : !usuarios.data?.length ? (
        <Vacio titulo="Todavía no hay usuarios">Creá uno por tienda con el formulario.</Vacio>
      ) : (
        <ul className="flex flex-col divide-y divide-surface-container">
          {usuarios.data.map((u) => (
            <li key={u.id} className="flex items-center gap-space-sm py-3">
              <LogoTienda regla={tiendas.find((t) => t.id === u.tiendaId)?.regla} className="h-7 w-7" />
              <span className="flex-1 min-w-0 flex flex-col">
                <span className="font-title-md text-title-md text-on-surface truncate">{u.username}</span>
                <span className="font-body-sm text-body-sm text-outline">{u.tienda}</span>
              </span>
              <button type="button" onClick={() => setCambiando(u)} aria-label={`Cambiar la contraseña de ${u.username}`} title="Cambiar contraseña"
                className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-surface-container-high text-secondary">
                <Icono nombre="key" className="text-[18px]" />
              </button>
              <button type="button" onClick={() => setABorrar(u)} aria-label={`Borrar ${u.username}`} title="Borrar"
                className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-error-container/50 text-error">
                <Icono nombre="delete" className="text-[18px]" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {aBorrar && (
        <Confirmar titulo="¿Borrar este usuario?" textoConfirmar="Borrar usuario" peligro ocupado={borrar.isPending}
          confirmar={confirmarBorrado} cancelar={() => setABorrar(null)}>
          <p><strong className="text-on-surface">{aBorrar.username}</strong> ({aBorrar.tienda}) deja de poder entrar al panel en el momento.</p>
          <p>Las fechas que cargó quedan como están.</p>
        </Confirmar>
      )}
      {cambiando && <CambiarClave usuario={cambiando} cerrar={() => setCambiando(null)} avisar={avisar} />}
    </Tarjeta>
  )
}

function CambiarClave({ usuario, cerrar, avisar }: { usuario: UsuarioTienda; cerrar: () => void; avisar: (r: Resultado) => void }) {
  const cambiar = useCambiarClave()
  const [clave, setClave] = useState('')
  const guardar = () => {
    cambiar.mutate({ id: usuario.id, password: clave }, {
      onSuccess: () => {
        cerrar()
        avisar({ tipo: 'ok', texto: <>Contraseña de <strong>{usuario.username}</strong> cambiada.</> })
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
