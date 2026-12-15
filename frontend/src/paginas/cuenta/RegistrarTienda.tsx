// /tiendas/registrar (B3): quien tiene cuenta pide sumar su tienda. Un admin la revisa; si la aprueba, queda de
// dueño y se le activa el modo tienda. Si la rechaza, ve el motivo y la corrige acá mismo.

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { useCancelarPedidoTienda, useGuardarPedidoTienda, useMiPedidoTienda } from '../../api/consultas'
import type { DatosTiendaNueva, PedidoTienda } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { claseCampo } from '../admin/estilos'
import { AvisoOk, BotonCuenta, CampoTexto, ErrorFormulario } from './piezas'
import { erroresDe } from './validar'

const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const PROVINCIAS = ['CABA', 'Buenos Aires', 'Córdoba', 'Santa Fe', 'Mendoza', 'Otra provincia', 'Uruguay']
const TELEFONO = /^\+?[0-9 ()-]{6,30}$/
const INSTAGRAM = /^@?[A-Za-z0-9._]{1,30}$/

export function RegistrarTienda() {
  useTitulo('Registrar mi tienda')
  const sesion = useSesion()
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: '/tiendas/registrar' }} />
  return (
    <div className="contenedor py-space-xl flex justify-center">
      <section aria-label="Registrar mi tienda" className="w-full max-w-xl bg-surface-container-low border border-[#27272a] p-space-lg flex flex-col gap-space-md">
        <h1 className="font-headline-sm text-headline-sm text-primary">Registrar mi tienda</h1>
        {sesion.modos.jugador ? <Contenido /> : (
          <p className="font-body-md text-body-md text-on-surface-variant">
            Para registrar una tienda necesitás una cuenta con mail: <Link to="/registro" className="text-secondary hover:underline">creá la tuya</Link>.
          </p>
        )}
      </section>
    </div>
  )
}

function Contenido() {
  const pedido = useMiPedidoTienda()
  const [corrigiendo, setCorrigiendo] = useState(false)
  if (pedido.isPending) return <Cargando />
  if (pedido.isError) return <MensajeError error={pedido.error} reintentar={() => void pedido.refetch()} />
  const actual = pedido.data
  const listo = () => setCorrigiendo(false)
  // "corrigiendo" sobre uno aprobado es pedir otra tienda
  if (!actual || actual.estado === 'RECHAZADO' || corrigiendo) return <Formulario pedido={actual} listo={listo} />
  return actual.estado === 'APROBADO'
    ? <Aprobado pedido={actual} otra={() => setCorrigiendo(true)} />
    : <Enviado pedido={actual} corregir={() => setCorrigiendo(true)} />
}

/** Esperando al admin: los pasos que siguen, y corregir o cancelar. */
function Enviado({ pedido, corregir }: { pedido: PedidoTienda; corregir: () => void }) {
  const cancelar = useCancelarPedidoTienda()
  const [seguro, setSeguro] = useState(false)
  return (
    <div className="flex flex-col gap-space-md">
      <div role="status" className="flex flex-col gap-1 border-l-[3px] border-primary bg-surface-container-lowest px-space-sm py-space-sm">
        <span className="font-headline-sm text-headline-sm text-primary">Pedido enviado</span>
        <span className="font-body-md text-body-md text-on-surface">
          Pediste sumar <strong>{pedido.nombre}</strong>. Te avisamos por mail a {pedido.email}.
        </span>
      </div>
      <ol className="flex flex-col">
        {[
          ['Un admin la revisa', 'Puede escribirte por WhatsApp para confirmar que es tuya.'],
          ['Te avisamos por mail', 'Hasta entonces, la tienda no aparece en Lairen.'],
          ['Se activa el modo tienda', 'Ahí armás tu equipo: organizadores y jueces.'],
        ].map(([titulo, texto], i) => (
          <li key={titulo} className="flex gap-space-sm py-space-sm border-t border-[#27272a]">
            <strong className="w-6 font-headline-sm text-headline-sm text-primary leading-none">{i + 1}</strong>
            <span className="flex flex-col font-body-md text-body-md text-on-surface">
              {titulo}<span className="font-body-sm text-body-sm text-outline">{texto}</span>
            </span>
          </li>
        ))}
      </ol>
      <ErrorFormulario error={cancelar.error} />
      <div className="flex flex-wrap gap-space-sm">
        <button type="button" onClick={corregir}
          className="flex-1 min-w-32 px-4 py-3 bg-surface-container-high text-on-surface font-label-md text-label-md uppercase tracking-wider">
          Corregir
        </button>
        {seguro ? (
          <button type="button" onClick={() => cancelar.mutate()} disabled={cancelar.isPending}
            className="flex-1 min-w-32 px-4 py-3 bg-error-container text-on-error-container font-label-md text-label-md uppercase tracking-wider disabled:opacity-50">
            Sí, cancelar el pedido
          </button>
        ) : (
          <button type="button" onClick={() => setSeguro(true)}
            className="flex-1 min-w-32 px-4 py-3 bg-surface-container-high text-on-surface-variant font-label-md text-label-md uppercase tracking-wider">
            Cancelar pedido
          </button>
        )}
      </div>
    </div>
  )
}

function Aprobado({ pedido, otra }: { pedido: PedidoTienda; otra: () => void }) {
  return (
    <div className="flex flex-col gap-space-md">
      <AvisoOk>
        ¡{pedido.nombre} ya está aprobada! Sos su dueño: elegí el modo tienda en Mi cuenta para armar tu equipo.
      </AvisoOk>
      <Link to="/cuenta" className="flex items-center justify-center gap-2 px-5 py-3 bg-secondary text-on-secondary font-label-md text-label-md uppercase tracking-wider">
        <Icono nombre="person" className="text-[18px]" /> Ir a mi cuenta
      </Link>
      <button type="button" onClick={otra} className="self-start font-body-md text-body-md text-secondary hover:underline">
        Registrar otra tienda
      </button>
    </div>
  )
}

/** Pedir la tienda, o corregir el pedido (si se lo rechazaron, con el motivo arriba). */
function Formulario({ pedido, listo }: { pedido: PedidoTienda | null; listo: () => void }) {
  const guardar = useGuardarPedidoTienda()
  const corregir = pedido !== null && pedido.estado !== 'APROBADO'
  const inicial = corregir ? pedido : null
  const [datos, setDatos] = useState<DatosTiendaNueva>({
    nombre: inicial?.nombre ?? '',
    diasJuego: inicial?.diasJuego ?? [],
    direccion: inicial?.direccion ?? '',
    provincia: inicial?.provincia ?? 'CABA',
    ciudad: inicial?.ciudad ?? '',
    whatsapp: inicial?.whatsapp ?? '',
    instagram: inicial?.instagram ?? '',
  })
  const [intento, setIntento] = useState(false)
  const poner = (campo: keyof DatosTiendaNueva) => (valor: string) => setDatos((d) => ({ ...d, [campo]: valor }))
  const tocarDia = (dia: string) => setDatos((d) => ({
    ...d, diasJuego: d.diasJuego.includes(dia) ? d.diasJuego.filter((x) => x !== dia) : [...d.diasJuego, dia],
  }))

  const del = erroresDe(guardar.error)
  const errores = {
    nombre: intento && !datos.nombre.trim() ? 'Poné el nombre de la tienda.' : del.nombre,
    dias: intento && datos.diasJuego.length === 0 ? 'Elegí al menos un día.' : del.diasJuego,
    direccion: intento && !datos.direccion.trim() ? 'Poné la dirección, así te encuentran.' : del.direccion,
    whatsapp: intento && !TELEFONO.test(datos.whatsapp.trim()) ? 'Dejanos un WhatsApp para confirmar que es tuya.' : del.whatsapp,
    instagram: intento && datos.instagram.trim() && !INSTAGRAM.test(datos.instagram.trim())
      ? 'Solo el usuario: letras, números, punto o guion bajo.' : del.instagram,
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (!datos.nombre.trim() || !datos.diasJuego.length || !datos.direccion.trim() || !TELEFONO.test(datos.whatsapp.trim())
      || (datos.instagram.trim() && !INSTAGRAM.test(datos.instagram.trim()))) return
    guardar.mutate({ datos, corregir }, { onSuccess: listo })
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-space-lg">
      {pedido?.estado === 'RECHAZADO' && (
        <p role="alert" className="flex items-start gap-2 border-l-[3px] border-error bg-surface-container-lowest px-space-sm py-2 font-body-md text-body-md text-on-surface">
          <Icono nombre="info" className="text-error text-[20px]" />
          <span>Un admin revisó tu pedido y pidió cambios: <strong>{pedido.motivo}</strong>. Corregilo y mandalo de nuevo.</span>
        </p>
      )}
      <Grupo titulo="Tu tienda">
        <CampoTexto etiqueta="Nombre de la tienda" valor={datos.nombre} cambiar={poner('nombre')} autoComplete="organization"
          maxLength={60} error={errores.nombre} />
        <Dias elegidos={datos.diasJuego} tocar={tocarDia} error={errores.dias} />
      </Grupo>
      <Grupo titulo="Dónde queda">
        <CampoTexto etiqueta="Dirección" valor={datos.direccion} cambiar={poner('direccion')} autoComplete="street-address"
          maxLength={200} error={errores.direccion} />
        <div className="grid sm:grid-cols-2 gap-space-md">
          <Provincia valor={datos.provincia} cambiar={poner('provincia')} />
          <CampoTexto etiqueta="Ciudad o barrio" valor={datos.ciudad} cambiar={poner('ciudad')} maxLength={80} error={del.ciudad} />
        </div>
      </Grupo>
      <Grupo titulo="Contacto">
        <CampoTexto etiqueta="WhatsApp" tipo="tel" valor={datos.whatsapp} cambiar={poner('whatsapp')} autoComplete="tel"
          maxLength={30} ayuda="Lo ve solo el admin, para confirmar que la tienda es tuya." error={errores.whatsapp} />
        <CampoTexto etiqueta="Instagram (opcional)" valor={datos.instagram} cambiar={poner('instagram')} maxLength={31}
          error={errores.instagram} />
      </Grupo>
      <ErrorFormulario error={guardar.error} />
      <div className="flex flex-col gap-space-sm">
        <BotonCuenta icono="send" ocupado={guardar.isPending}>{corregir ? 'Mandar de nuevo' : 'Enviar pedido'}</BotonCuenta>
        {corregir && pedido.estado === 'PENDIENTE' && (
          <button type="button" onClick={listo} className="self-center font-body-md text-body-md text-secondary hover:underline">
            Dejarlo como estaba
          </button>
        )}
        <p className="font-body-sm text-body-sm text-outline">
          Un admin revisa cada tienda antes de publicarla. El logo lo carga después el admin.
        </p>
      </div>
    </form>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-space-md min-w-0">
      <legend className="pb-space-sm font-headline-sm text-headline-sm text-on-surface">{titulo}</legend>
      {children}
    </fieldset>
  )
}

function Dias({ elegidos, tocar, error }: { elegidos: string[]; tocar: (dia: string) => void; error?: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <span id={id} className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Días de juego</span>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1">
        {DIAS.map((dia) => {
          const on = elegidos.includes(dia)
          return (
            <button key={dia} type="button" onClick={() => tocar(dia)} aria-pressed={on} aria-label={dia}
              className={`flex-1 min-w-11 h-11 font-label-md text-label-md ${on ? 'bg-primary-container text-on-primary' : 'bg-surface-container-high text-on-surface-variant'}`}>
              {dia.slice(0, 2)}
            </button>
          )
        })}
      </div>
      {error && <span role="alert" className="font-body-sm text-body-sm text-error">{error}</span>}
    </div>
  )
}

function Provincia({ valor, cambiar }: { valor: string; cambiar: (v: string) => void }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Provincia o país</label>
      <select id={id} value={valor} onChange={(e) => cambiar(e.target.value)} className={claseCampo()}>
        {(PROVINCIAS.includes(valor) ? PROVINCIAS : [valor, ...PROVINCIAS]).map((p) => <option key={p}>{p}</option>)}
      </select>
    </div>
  )
}
