// Link del mail que llega cuando una tienda te sumó a un evento sin tener cuenta (/cuenta/terminar?codigo=...):
// elegís la contraseña (o seguís con Google) y la cuenta queda con todo lo que la tienda ya cargó.

import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useCuentaPorTerminar, useMiCuenta, useMisInscripciones, usePerfil, useTerminarCuenta } from '../../api/consultas'
import { useTitulo } from '../../layout/useTitulo'
import { BOTON_PRINCIPAL } from '../../ui/clases'
import { Cargando } from '../../ui/Estados'
import { diaMes, momentoArgentina } from '../../ui/formato'
import { EntrarConGoogle } from './EntrarConGoogle'
import { Acepto, BotonCuenta, CampoClave, DondeJugas, ErrorFormulario, PantallaCuenta } from './piezas'
import { problemaClave } from './validar'

export function TerminarCuenta() {
  useTitulo('Terminá tu cuenta')
  const codigo = useSearchParams()[0].get('codigo') ?? ''
  const cuenta = useCuentaPorTerminar(codigo)
  const terminar = useTerminarCuenta()
  const [clave, setClave] = useState('')
  const [provincia, setProvincia] = useState('')
  const [acepta, setAcepta] = useState(false)
  const [intento, setIntento] = useState(false)

  const invitacion = cuenta.data?.invitacion ? `/cuenta/invitacion/${cuenta.data.invitacion}` : undefined
  if (terminar.isSuccess) return invitacion ? <Navigate to={invitacion} replace /> : <Lista />
  if (codigo && cuenta.isPending) return <Cargando />
  if (!cuenta.data) {
    return (
      <PantallaCuenta portada titulo="El link no sirve" bajada="Ya se usó o pasaron más de 7 días. Si no llegaste a poner una contraseña, pedí una nueva con tu email.">
        <Link to="/cuenta/olvide" className={BOTON_PRINCIPAL}>Pedir una contraseña</Link>
      </PantallaCuenta>
    )
  }
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (!problemaClave(clave) && acepta) terminar.mutate({ codigo, password: clave, provincia })
  }
  return (
    <PantallaCuenta portada titulo="Terminá tu cuenta" bajada={`${cuenta.data.tienda} ya cargó estos datos.`}>
      <dl>
        {[['Email', cuenta.data.email], ['Usuario', cuenta.data.username]].map(([que, valor]) => (
          <div key={que} className="flex justify-between gap-4 py-3 border-t border-surface-container-highest text-[15px]">
            <dt className="text-on-surface-variant">{que}</dt><dd className="min-w-0 font-semibold text-right break-words">{valor}</dd>
          </div>
        ))}
      </dl>
      <EntrarConGoogle antes volverA={invitacion} />
      <p className="font-body-sm text-body-sm text-on-surface-variant">Si seguís con Google, también aceptás los términos y la política de privacidad.</p>
      <form onSubmit={enviar} noValidate className="flex flex-col gap-4.5">
        <CampoClave valor={clave} cambiar={setClave} autoComplete="new-password" ayuda={problemaClave(clave) ? 'Mínimo 8 caracteres, con letras y números.' : 'Contraseña válida.'}
          error={intento ? problemaClave(clave) ?? undefined : undefined} />
        <DondeJugas valor={provincia} cambiar={setProvincia} ayuda="Para mostrarte los torneos cerca tuyo." />
        <Acepto valor={acepta} cambiar={setAcepta} intento={intento} />
        <ErrorFormulario error={terminar.error} />
        <BotonCuenta ocupado={terminar.isPending}><span className="normal-case text-[15px] font-bold tracking-normal">Terminar mi cuenta</span></BotonCuenta>
      </form>
    </PantallaCuenta>
  )
}

/** La cuenta ya con lo que cargaron las tiendas: dónde está anotado y lo que jugó. */
function Lista() {
  const anotado = useMisInscripciones().data ?? []
  const historial = usePerfil(useMiCuenta().data?.jugadorId ?? undefined).data?.historial ?? []
  const filas = [
    ...anotado.map((i) => ({ id: i.evento.id, nombre: i.evento.nombre, cuando: i.evento.inicio ? `${momentoArgentina(i.evento.inicio).largo}, ${momentoArgentina(i.evento.inicio).hora}` : '',
      estado: i.lugarEspera === null ? 'En la lista' : `${i.lugarEspera}.º en espera`, proximo: true })),
    ...historial.map((h) => ({ id: h.eventoId, nombre: h.nombre, cuando: diaMes(h.dia, true), estado: h.posicion ? `${h.posicion}.º` : '', proximo: false })),
  ]
  return (
    <PantallaCuenta portada titulo="Tu cuenta está lista" bajada="Vinculamos todo lo que las tiendas cargaron con tu email.">
      {filas.length > 0 && (
        <ul className="flex flex-col gap-1">
          {filas.map((f) => (
            <li key={f.id} className="flex items-center gap-3.5 px-4 py-3.5 bg-surface-container-low">
              <span className="flex-1 min-w-0">
                <span className="block font-headline-sm text-[19px] leading-[1.2]">{f.nombre}</span>
                <span className="block pt-0.5 text-[13px] leading-[18px] text-on-surface-variant">{f.cuando}</span>
              </span>
              <span className={`flex-none text-sm font-semibold ${f.proximo ? 'text-primary' : ''}`}>{f.estado}</span>
            </li>
          ))}
        </ul>
      )}
      <Link to="/" className={BOTON_PRINCIPAL}>Ir a mi inicio</Link>
    </PantallaCuenta>
  )
}
