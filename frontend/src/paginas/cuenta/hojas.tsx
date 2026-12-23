// Las pantallas que se abren desde la pestaña Mi cuenta: Mis datos, Cambiar contraseña y Privacidad.

import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import {
  useBorrarMiCuenta, useCambiarMiClave, useGuardarMisDatos, useGuardarPrivacidad, useOlvideClave, useSacarMiFoto, useSubirMiFoto,
  useTiendasActivas,
} from '../../api/consultas'
import type { Cuenta, Privacidad as DatosPrivacidad } from '../../api/tipos'
import { BOTON_CHICO, BOTON_PELIGRO, BOTON_SECUNDARIO, filaClara } from '../../ui/clases'
import { ARCO, FotoPerfil } from '../../ui/FotoPerfil'
import { Icono } from '../../ui/Icono'
import { PROVINCIAS } from '../../ui/tiendas'
import { Volver } from '../../ui/Volver'
import { claseCampo } from '../admin/estilos'
import { AvisoOk, BotonCuenta, CampoClave, CampoTexto, ErrorFormulario } from './piezas'
import { erroresDe, problemaClave } from './validar'

export type Hoja = 'datos' | 'clave' | 'privacidad'
/** La pestaña Mi cuenta, de donde salen. */
export const EN_MI_CUENTA = '#cuenta'
const LINK = 'min-h-11 text-sm text-primary underline hover:text-primary-fixed'

function Marco({ titulo, bajada, volver = `/cuenta${EN_MI_CUENTA}`, children }: { titulo: string; bajada?: string; volver?: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="w-full max-w-[620px] flex flex-col gap-5 lg:gap-6">
      <header className="flex flex-col gap-1.5">
        <Volver to={volver} />
        <h1 className="pt-2.5 font-headline-lg text-[32px] lg:text-[40px] leading-[1.1] font-semibold text-on-surface">{titulo}</h1>
        {bajada && <p className="text-[15px] text-on-surface-variant">{bajada}</p>}
      </header>
      {children}
    </section>
  )
}

// ------------------------------------------------------------------ mis datos

export function MisDatos({ cuenta }: { cuenta: Cuenta }) {
  const guardar = useGuardarMisDatos()
  const { data: tiendas = [] } = useTiendasActivas()
  const [datos, setDatos] = useState({
    nombre: cuenta.nombre, username: cuenta.username, email: cuenta.email, provincia: cuenta.provincia ?? '', tiendaId: cuenta.tiendaId,
  })
  const errores = erroresDe(guardar.error)
  const poner = (cambio: Partial<typeof datos>) => {
    guardar.reset() // saca el "Cambios guardados" o el error de antes
    setDatos({ ...datos, ...cambio })
  }
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    // con el email sin confirmar vuelve a quedar el de siempre
    guardar.mutate({ ...datos, email: datos.email.trim() }, { onSuccess: (c) => setDatos((d) => ({ ...d, nombre: c.nombre, email: c.email })) })
  }
  return (
    <Marco titulo="Mis datos">
      <Foto cuenta={cuenta} />
      <form onSubmit={enviar} aria-label="Mis datos" className="flex flex-col gap-5 lg:gap-6">
        <CampoTexto etiqueta="Nombre y apellido" valor={datos.nombre} cambiar={(nombre) => poner({ nombre })} autoComplete="name" required maxLength={120} error={errores.nombre} />
        <CampoTexto etiqueta="Usuario" valor={datos.username} cambiar={(username) => poner({ username })} autoComplete="username" required maxLength={50} error={errores.username} />
        <CampoTexto etiqueta="Email" tipo="email" valor={datos.email} cambiar={(email) => poner({ email })} autoComplete="email" required maxLength={254}
          error={errores.email} ayuda={cuenta.emailNuevo ? `Falta confirmar ${cuenta.emailNuevo}: abrí el link que te mandamos.` : 'Si lo cambiás, te mandamos un link para confirmarlo.'} />
        <Lista etiqueta="Dónde jugás" valor={datos.provincia} cambiar={(provincia) => poner({ provincia })}>
          <option value="">Sin elegir</option>
          {PROVINCIAS.map((p) => <option key={p}>{p}</option>)}
        </Lista>
        <Lista etiqueta="Tu tienda de siempre" valor={String(datos.tiendaId ?? '')} cambiar={(id) => poner({ tiendaId: id ? Number(id) : null })}>
          <option value="">Ninguna</option>
          {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
        </Lista>
        <div className="flex items-center justify-between gap-4 py-1 border-y border-surface-container-highest text-[15px]">
          <span className="font-semibold">Contraseña</span>
          <Link to={cuenta.tieneClave ? '/cuenta/clave' : '/cuenta/olvide'} className={`${LINK} inline-flex items-center`}>
            {cuenta.tieneClave ? 'Cambiar contraseña' : 'Crear una contraseña'}
          </Link>
        </div>
        <ErrorFormulario error={guardar.error} />
        {guardar.isSuccess && <AvisoOk>Cambios guardados.{guardar.data.emailNuevo && ` Te mandamos un link a ${guardar.data.emailNuevo} para confirmarlo.`}</AvisoOk>}
        <BotonCuenta ocupado={guardar.isPending}>Guardar cambios</BotonCuenta>
      </form>
    </Marco>
  )
}

function Lista({ etiqueta, valor, cambiar, children }: { etiqueta: string; valor: string; cambiar: (v: string) => void; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold text-on-surface">{etiqueta}</span>
      <select value={valor} onChange={(e) => cambiar(e.target.value)} className={claseCampo()}>{children}</select>
    </label>
  )
}

function Foto({ cuenta }: { cuenta: Cuenta }) {
  const subir = useSubirMiFoto()
  const sacar = useSacarMiFoto()
  const texto = cuenta.foto ? 'Cambiar foto' : 'Elegir foto'
  return (
    <div className="flex flex-col gap-4 pb-4.5 border-b border-surface-container-highest">
      <div className="flex items-center gap-4.5">
        <FotoPerfil foto={cuenta.foto} nombre={cuenta.nombre} className={`w-16 h-19.5 text-4xl ${ARCO}`} />
        <div className="flex flex-col gap-2 min-w-0">
          <span className="text-sm font-semibold">Foto de perfil</span>
          <span className="flex flex-wrap items-center gap-x-4.5 gap-y-1">
            <label className={`${BOTON_CHICO} cursor-pointer focus-within:outline-2 focus-within:outline-primary ${subir.isPending ? 'opacity-50 pointer-events-none' : ''}`}>
              <Icono nombre="photo_camera" className="text-[18px]" /> {texto}
              <input type="file" accept="image/*" aria-label={texto} className="sr-only"
                onChange={(e) => { const foto = e.target.files?.[0]; if (foto) subir.mutate(foto); e.target.value = '' }} />
            </label>
            {cuenta.foto && <button type="button" onClick={() => sacar.mutate()} disabled={sacar.isPending} className={LINK}>Sacarla</button>}
          </span>
        </div>
      </div>
      <ErrorFormulario error={subir.error ?? sacar.error} />
    </div>
  )
}

// ----------------------------------------------------------------- contraseña

export function CambiarClave({ cuenta }: { cuenta: Cuenta }) {
  const cambiar = useCambiarMiClave()
  const olvide = useOlvideClave()
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [intento, setIntento] = useState(false)
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (actual && !problemaClave(nueva)) cambiar.mutate({ actual, nueva })
  }
  return (
    <Marco titulo="Cambiar contraseña" volver="/cuenta/datos">
      {cambiar.isSuccess ? <AvisoOk>Contraseña cambiada. Las otras sesiones se cerraron.</AvisoOk> : (
        <form onSubmit={enviar} noValidate aria-label="Cambiar contraseña" className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <CampoClave etiqueta="Contraseña actual" valor={actual} cambiar={setActual} autoComplete="current-password"
              error={intento && !actual ? 'Escribí tu contraseña actual.' : undefined} />
            <button type="button" onClick={() => olvide.mutate(cuenta.email)} disabled={olvide.isPending} className={`${LINK} self-start`}>Me olvidé la contraseña</button>
            {olvide.isSuccess && <AvisoOk>Te mandamos un mail a {cuenta.email} para crear una nueva.</AvisoOk>}
          </div>
          <CampoClave etiqueta="Contraseña nueva" valor={nueva} cambiar={setNueva} autoComplete="new-password"
            ayuda="Mínimo 8 caracteres, con letras y números." error={intento ? problemaClave(nueva) ?? undefined : undefined} />
          <ErrorFormulario error={cambiar.error ?? olvide.error} />
          <BotonCuenta ocupado={cambiar.isPending}>Cambiar contraseña</BotonCuenta>
        </form>
      )}
    </Marco>
  )
}

// ----------------------------------------------------------------- privacidad

const OPCIONES: { clave: keyof DatosPrivacidad; titulo: string; detalle: string }[] = [
  { clave: 'resultados', titulo: 'Mostrar mis resultados', detalle: 'Tu historial y tus torneos' },
  { clave: 'rivales', titulo: 'Mostrar mis rivales', detalle: 'Cuánto ganaste y perdiste contra cada uno' },
  { clave: 'lugar', titulo: 'Mostrar dónde juego', detalle: 'Tu provincia y tu tienda de siempre' },
]

export function Privacidad({ cuenta }: { cuenta: Cuenta }) {
  const guardar = useGuardarPrivacidad()
  const p = guardar.isPending ? guardar.variables : cuenta.privacidad
  return (
    <Marco titulo="Privacidad" bajada="Tu nombre y tu puesto en las tablas de los torneos se ven siempre.">
      <div className="flex flex-col gap-1">
        {OPCIONES.map(({ clave, titulo, detalle }) => (
          <button key={clave} type="button" role="switch" aria-checked={p[clave]} aria-label={titulo} disabled={guardar.isPending}
            onClick={() => guardar.mutate({ ...p, [clave]: !p[clave] })}
            className={`w-full flex items-center gap-4 min-h-18 px-4 py-3 text-left transition-colors ${filaClara(false)}`}>
            <span className="flex-1 min-w-0">
              <span className="block text-[15px] font-semibold text-on-surface">{titulo}</span>
              <span className="block font-body-sm text-body-sm text-on-surface-variant">{detalle}</span>
            </span>
            <span aria-hidden="true" className={`flex-none w-12 h-7 p-1 rounded-full transition-colors ${p[clave] ? 'bg-primary' : 'bg-surface-container-highest'}`}>
              <span className={`block w-5 h-5 rounded-full transition-transform ${p[clave] ? 'translate-x-5 bg-on-primary' : 'bg-outline'}`} />
            </span>
          </button>
        ))}
      </div>
      <ErrorFormulario error={guardar.error} />
      <BorrarCuenta />
    </Marco>
  )
}

function BorrarCuenta() {
  const borrar = useBorrarMiCuenta() // al borrarla se cierra la sesión y la pantalla manda a entrar
  const [seguro, setSeguro] = useState(false)
  if (!seguro) return <button type="button" onClick={() => setSeguro(true)} className={`${BOTON_PELIGRO} w-full mt-3`}>Borrar mi cuenta</button>
  return (
    <section aria-label="Borrar mi cuenta" className="mt-3 flex flex-col gap-3.5 p-4 border border-[#a12a2a]">
      <p className="text-[15px]"><strong>¿Borrás tu cuenta?</strong> Se borran tus datos. Tus resultados quedan en las tablas, sin tu nombre. No se puede deshacer.</p>
      <ErrorFormulario error={borrar.error} />
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => borrar.mutate()} disabled={borrar.isPending} className={`${BOTON_PELIGRO} flex-1 basis-32`}>Sí, borrarla</button>
        <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} flex-1 basis-32`}>Me quedo</button>
      </div>
    </section>
  )
}
