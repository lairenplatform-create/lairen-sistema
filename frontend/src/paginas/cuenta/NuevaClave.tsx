// Link del mail de "olvidé mi contraseña" (/cuenta/nueva-clave?codigo=...): elige una contraseña nueva
// y queda con la sesión iniciada. Las otras sesiones se cierran.

import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { useNuevaClave } from '../../api/consultas'
import { useTitulo } from '../../layout/useTitulo'
import { BotonCuenta, CampoClave, ErrorFormulario, PantallaCuenta } from './piezas'
import { problemaClave } from './validar'

export function NuevaClave() {
  useTitulo('Contraseña nueva')
  const codigo = useSearchParams()[0].get('codigo') ?? ''
  const nueva = useNuevaClave()
  const [clave, setClave] = useState('')
  const [intento, setIntento] = useState(false)

  if (nueva.isSuccess) return <Navigate to="/cuenta" replace state={{ claveCambiada: true }} />
  if (!codigo) {
    return (
      <PantallaCuenta titulo="Falta el link">
        <p className="font-body-md text-body-md text-on-surface-variant">Abrí el link del mail tal como llegó, o pedí uno nuevo.</p>
        <Link to="/cuenta/olvide" className="font-body-md text-body-md text-primary underline hover:text-primary-fixed">Pedir un link nuevo</Link>
      </PantallaCuenta>
    )
  }

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (!problemaClave(clave)) nueva.mutate({ codigo, password: clave })
  }
  return (
    <PantallaCuenta titulo="Elegí tu contraseña nueva">
      <form onSubmit={enviar} noValidate className="flex flex-col gap-space-md">
        <CampoClave etiqueta="Contraseña nueva" valor={clave} cambiar={setClave} autoComplete="new-password"
          ayuda="Mínimo 8 caracteres, con letras y números." error={intento ? problemaClave(clave) ?? undefined : undefined} />
        <ErrorFormulario error={nueva.error} />
        <BotonCuenta ocupado={nueva.isPending}>Guardar y entrar</BotonCuenta>
      </form>
      {nueva.isError && <Link to="/cuenta/olvide" className="font-body-md text-body-md text-primary underline hover:text-primary-fixed">Pedir un link nuevo</Link>}
    </PantallaCuenta>
  )
}
