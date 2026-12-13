// "Me olvidé la contraseña": pide el email y manda un link. La respuesta es la misma tenga o no cuenta.

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useOlvideClave } from '../../api/consultas'
import { useTitulo } from '../../layout/useTitulo'
import { AvisoOk, BotonCuenta, CampoTexto, ErrorFormulario, PantallaCuenta } from './piezas'

export function OlvideClave() {
  useTitulo('Recuperar contraseña')
  const olvide = useOlvideClave()
  const [email, setEmail] = useState('')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    olvide.mutate(email.trim())
  }
  return (
    <PantallaCuenta titulo="Recuperar contraseña" bajada="Te mandamos un link para elegir una nueva.">
      {olvide.isSuccess ? (
        <AvisoOk>Si <strong>{email.trim()}</strong> tiene una cuenta, te llegó un mail con el link. Vence en 1 hora; fijate también en spam.</AvisoOk>
      ) : (
        <form onSubmit={enviar} className="flex flex-col gap-space-md">
          <CampoTexto etiqueta="Email" tipo="email" valor={email} cambiar={setEmail} autoComplete="email" required maxLength={254} />
          <ErrorFormulario error={olvide.error} />
          <BotonCuenta icono="forward_to_inbox" ocupado={olvide.isPending} disabled={!email.trim()}>Mandar link</BotonCuenta>
        </form>
      )}
      <Link to="/entrar" className="font-body-md text-body-md text-secondary hover:underline">Volver a entrar</Link>
    </PantallaCuenta>
  )
}
