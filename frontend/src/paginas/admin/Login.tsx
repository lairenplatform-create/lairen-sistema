// Login de admin. No tiene export en Stitch: usa los inputs y botones de DESIGN.md.

import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../../api/cliente'
import { useLogin } from '../../api/consultas'
import { useHaySesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Icono } from '../../ui/Icono'

export function Login() {
  useTitulo('Ingreso admin')
  const haySesion = useHaySesion()
  const navegar = useNavigate()
  const volverA = (useLocation().state as { volverA?: string } | null)?.volverA ?? '/admin'
  const login = useLogin()
  const [usuario, setUsuario] = useState('')
  const [clave, setClave] = useState('')

  if (haySesion && !login.isSuccess) return <Navigate to={volverA} replace />

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    login.mutate({ usuario, clave }, { onSuccess: () => navegar(volverA, { replace: true }) })
  }

  return (
    <main className="min-h-dvh flex items-center justify-center px-margin">
      <form onSubmit={enviar} className="w-full max-w-sm bg-surface-container-low border border-surface-container-highest p-space-lg flex flex-col gap-space-md">
        <div className="flex items-center gap-space-sm">
          <img src="/lairen.webp" alt="" className="h-12 w-auto" />
          <div className="flex flex-col">
            <h1 className="font-headline-sm text-headline-sm text-primary leading-none">Panel Admin</h1>
            <img src="/lairen-letras.webp" alt="Lairen La Historia" className="mt-2 h-8 w-auto self-start" />
          </div>
        </div>

        <Campo etiqueta="Usuario" autoComplete="username" valor={usuario} cambiar={setUsuario} />
        <Campo etiqueta="Contraseña" tipo="password" autoComplete="current-password" valor={clave} cambiar={setClave} />

        {login.isError && (
          <p role="alert" className="border-l-[3px] border-error bg-surface-container-lowest px-space-md py-space-sm font-body-sm text-body-sm text-on-surface-variant">
            {mensajeError(login.error)}
          </p>
        )}

        <button
          type="submit"
          disabled={login.isPending || !usuario || !clave}
          className="flex items-center justify-center gap-2 px-4 py-2.5 bg-primary-container hover:bg-[#ea580c] hover:shadow-brasa text-surface-container-lowest font-label-md text-label-md uppercase tracking-wider transition-all disabled:opacity-50 disabled:pointer-events-none"
        >
          <Icono nombre="lock_open" className="text-[18px]" />
          {login.isPending ? 'Ingresando…' : 'Ingresar'}
        </button>
        <Link to="/" className="self-center font-label-sm text-label-sm text-on-surface-variant hover:text-on-surface">
          ‹ Volver al torneo
        </Link>
      </form>
    </main>
  )
}

function mensajeError(error: unknown) {
  if (!(error instanceof ApiError)) return 'No se pudo ingresar.'
  if (error.status === 401) return 'Usuario o contraseña incorrectos.'
  if (error.status === 429) return `Demasiados intentos. Esperá ${error.reintentarEn ?? 60} segundos y probá de nuevo.`
  return error.message
}

function Campo({ etiqueta, valor, cambiar, tipo = 'text', autoComplete }: {
  etiqueta: string
  valor: string
  cambiar: (v: string) => void
  tipo?: string
  autoComplete?: string
}) {
  return (
    <label className="flex flex-col gap-space-xs">
      <span className="font-label-sm text-label-sm text-outline">{etiqueta}</span>
      <input
        type={tipo}
        value={valor}
        autoComplete={autoComplete}
        onChange={(e) => cambiar(e.target.value)}
        className="bg-surface-container-lowest border border-surface-container-highest text-on-surface font-body-md text-body-md px-3 py-2 outline-none focus:border-oro"
      />
    </label>
  )
}
