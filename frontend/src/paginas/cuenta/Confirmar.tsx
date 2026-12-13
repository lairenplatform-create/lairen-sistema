// Link del mail de confirmación (/cuenta/confirmar?codigo=...): confirma la cuenta apenas se abre y
// deja la sesión iniciada.

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useConfirmarCuenta, useReenviarConfirmacion } from '../../api/consultas'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando } from '../../ui/Estados'
import { AvisoOk, BotonCuenta, CampoTexto, ErrorFormulario, PantallaCuenta } from './piezas'

export function Confirmar() {
  useTitulo('Confirmar cuenta')
  const codigo = useSearchParams()[0].get('codigo') ?? ''
  const confirmar = useConfirmarCuenta()
  const pedido = useRef(false)

  useEffect(() => {
    // una sola vez (en desarrollo, StrictMode monta dos veces y el código sirve una sola vez)
    if (codigo && !pedido.current) {
      pedido.current = true
      confirmar.mutate(codigo)
    }
  }, [codigo, confirmar])

  if (confirmar.isSuccess) return <Navigate to="/cuenta" replace state={{ bienvenida: true }} />
  if (codigo && !confirmar.isError) {
    return <PantallaCuenta titulo="Confirmando tu cuenta…"><Cargando /></PantallaCuenta>
  }
  return (
    <PantallaCuenta titulo="No pudimos confirmar tu cuenta">
      <ErrorFormulario error={confirmar.error ?? new Error('Falta el código del link.')} />
      <Reenviar />
      <Link to="/entrar" className="font-body-md text-body-md text-secondary hover:underline">Ir a entrar</Link>
    </PantallaCuenta>
  )
}

function Reenviar() {
  const reenviar = useReenviarConfirmacion()
  const [email, setEmail] = useState('')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    reenviar.mutate(email.trim())
  }
  if (reenviar.isSuccess) return <AvisoOk>Si <strong>{email.trim()}</strong> tiene una cuenta sin confirmar, te llegó un link nuevo.</AvisoOk>
  return (
    <form onSubmit={enviar} className="flex flex-col gap-space-sm">
      <CampoTexto etiqueta="Tu email" tipo="email" valor={email} cambiar={setEmail} autoComplete="email" required maxLength={254}
        ayuda="Te mandamos un link nuevo." />
      <ErrorFormulario error={reenviar.error} />
      <BotonCuenta icono="forward_to_inbox" ocupado={reenviar.isPending} disabled={!email.trim()}>Mandar link nuevo</BotonCuenta>
    </form>
  )
}
