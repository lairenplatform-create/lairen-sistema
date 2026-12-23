// /tiendas/registrar (B3): quien tiene cuenta pide sumar su tienda. Un admin la revisa; si la aprueba, queda de
// dueño y se le activa el modo tienda. Si la rechaza, ve el motivo y la corrige acá mismo.

import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { useGuardarPedidoTienda, useMiPedidoTienda } from '../../api/consultas'
import type { DatosTiendaNueva, PedidoTienda } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError } from '../../ui/Estados'
import { BOTON_CHICO, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Icono } from '../../ui/Icono'
import { ArcoTienda } from '../../ui/LogoTienda'
import { Volver } from '../../ui/Volver'
import { claseCampo } from '../admin/estilos'
import { AvisoOk, BotonCuenta, CampoTexto, ErrorFormulario } from './piezas'
import { erroresDe } from './validar'
import { DIAS, PROVINCIAS } from '../../ui/tiendas'

const TELEFONO = /^\+?[0-9 ()-]{6,30}$/
const INSTAGRAM = /^@?[A-Za-z0-9._]{1,30}$/

export function RegistrarTienda() {
  useTitulo('Registrar mi tienda')
  const sesion = useSesion()
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: '/tiendas/registrar' }} />
  return (
    <div className="contenedor pt-5 pb-8 md:py-10">
      <section aria-label="Registrar mi tienda" className="w-full max-w-[640px] mx-auto flex flex-col gap-space-md">
        <Volver to="/tiendas" />
        <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">Registrar mi tienda</h1>
        {sesion.modos.jugador ? <Contenido /> : (
          <p className="font-body-md text-body-md text-on-surface-variant">
            Para registrar una tienda necesitás una cuenta con mail: <Link to="/registro" className="text-primary underline hover:text-primary-fixed">creá la tuya</Link>.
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

/** Esperando al admin: los pasos que siguen, y corregir. */
function Enviado({ pedido, corregir }: { pedido: PedidoTienda; corregir: () => void }) {
  return (
    <div className="flex flex-col gap-space-md">
      <div role="status" className="flex flex-col gap-1 p-space-md md:p-7 bg-gradient-to-br from-secondary-container to-surface-container-low to-60%">
        <span className="font-headline-md text-[32px] leading-10 font-semibold text-primary">Pedido enviado</span>
        <span className="font-body-md text-body-md text-on-surface">
          {[pedido.nombre, pedido.ciudad, pedido.provincia].filter(Boolean).join(', ')}
        </span>
      </div>
      <ol className="flex flex-col">
        {[
          ['Un admin la revisa', 'Puede escribirte por WhatsApp para confirmar que es tuya.'],
          ['Te avisamos por mail', 'Hasta entonces, la tienda no aparece en la lista.'],
          ['Se activa el modo Tienda', 'Ahí armás tu página, tus torneos y tu liga.'],
        ].map(([titulo, texto], i) => (
          <li key={titulo} className="flex gap-space-sm py-space-sm border-t border-surface-container-highest">
            <strong className="w-6 font-headline-sm text-headline-sm text-primary leading-none">{i + 1}</strong>
            <span className="flex flex-col font-body-md text-body-md text-on-surface">
              {titulo}<span className="font-body-sm text-body-sm text-outline">{texto}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-space-sm">
        <Link to="/tiendas" className={`${BOTON_SECUNDARIO} flex-1`}>Ver tiendas</Link>
        <button type="button" onClick={corregir}
          className={`${BOTON_SECUNDARIO} flex-1`}>
          Corregir
        </button>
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
      <Link to="/cuenta" className={BOTON_PRINCIPAL}>
        <Icono nombre="person" className="text-[18px]" /> Ir a mi cuenta
      </Link>
      <button type="button" onClick={otra} className="self-start font-body-md text-body-md text-primary underline hover:text-primary-fixed">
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
    logo: inicial?.logo ?? null,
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
    direccion: intento && !datos.direccion.trim() ? 'Poné la dirección, así te encuentran en el mapa.' : del.direccion,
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
        <Logo logo={datos.logo} cambiar={(logo) => setDatos((d) => ({ ...d, logo }))} />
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
        <BotonCuenta ocupado={guardar.isPending}>{corregir ? 'Mandar de nuevo' : 'Enviar pedido'}</BotonCuenta>
        {corregir && pedido.estado === 'PENDIENTE' && (
          <button type="button" onClick={listo} className="self-center font-body-md text-body-md text-primary underline hover:text-primary-fixed">
            Dejarlo como estaba
          </button>
        )}
        <p className="font-body-sm text-body-sm text-outline">
          Un admin revisa cada tienda antes de publicarla.
        </p>
      </div>
    </form>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-space-md min-w-0">
      <legend className="pb-space-sm font-headline-sm text-2xl font-semibold text-on-surface">{titulo}</legend>
      {children}
    </fieldset>
  )
}

/** Como en la base: base64 sin el "data:...", que se arma al mostrarlo. */
function Logo({ logo, cambiar }: { logo: string | null; cambiar: (logo: string) => void }) {
  const [error, setError] = useState('')
  const texto = logo ? 'Cambiar logo' : 'Elegir logo'
  const elegir = (archivo: File | undefined) => {
    if (!archivo) return
    if (archivo.size > 300 * 1024) return setError('El logo tiene que pesar menos de 300 KB.')
    setError('')
    const lector = new FileReader()
    lector.onload = () => cambiar((lector.result as string).split(',')[1])
    lector.readAsDataURL(archivo)
  }
  return (
    <div className="flex items-center gap-4">
      <ArcoTienda regla={null} subido={logo && `data:image/*;base64,${logo}`} />
      <div className="flex flex-col items-start gap-1.5">
        <span className="text-sm font-semibold text-on-surface">Logo</span>
        <label className={`${BOTON_CHICO} cursor-pointer focus-within:outline-2 focus-within:outline-primary`}>
          {texto}
          <input type="file" accept="image/png,image/jpeg,image/webp" aria-label={texto} className="sr-only"
            onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        {error && <span role="alert" className="font-body-sm text-body-sm text-error">{error}</span>}
      </div>
    </div>
  )
}

function Dias({ elegidos, tocar, error }: { elegidos: string[]; tocar: (dia: string) => void; error?: string }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <span id={id} className="text-sm font-semibold text-on-surface">Días de juego</span>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1">
        {DIAS.map((dia) => {
          const on = elegidos.includes(dia)
          return (
            <button key={dia} type="button" onClick={() => tocar(dia)} aria-pressed={on} aria-label={dia}
              className={`flex-1 min-w-11 h-11 font-label-md text-label-md ${on ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest'}`}>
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
      <label htmlFor={id} className="text-sm font-semibold text-on-surface">Provincia o país</label>
      <select id={id} value={valor} onChange={(e) => cambiar(e.target.value)} className={claseCampo()}>
        {(PROVINCIAS.includes(valor) ? PROVINCIAS : [valor, ...PROVINCIAS]).map((p) => <option key={p}>{p}</option>)}
      </select>
    </div>
  )
}
