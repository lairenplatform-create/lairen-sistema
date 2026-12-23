// Botón oficial "Continuar con Google" (Google Identity Services). Google le da al front un ID token
// firmado y el back lo verifica. Sin VITE_GOOGLE_CLIENT_ID no se muestra nada.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { clientIdGoogle } from './google'

const SCRIPT = 'https://accounts.google.com/gsi/client'

interface GoogleId {
  initialize(opciones: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: 'popup' }): void
  renderButton(elemento: HTMLElement, opciones: Record<string, unknown>): void
}
declare global {
  interface Window {
    google?: { accounts: { id: GoogleId } }
  }
}

let cargando: Promise<GoogleId> | null = null

/** Carga el script de Google una sola vez. */
function cargarGoogle(): Promise<GoogleId> {
  if (window.google) return Promise.resolve(window.google.accounts.id)
  cargando ??= new Promise((resolver, rechazar) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.async = true
    script.onload = () => (window.google ? resolver(window.google.accounts.id) : rechazar(new Error('sin google')))
    script.onerror = () => {
      cargando = null
      rechazar(new Error('No se pudo cargar Google'))
    }
    document.head.appendChild(script)
  })
  return cargando
}

/** El botón; al elegir la cuenta llama a {@code alEntrar} con el ID token. */
export function BotonGoogle({ alEntrar, texto = 'continue_with' }: {
  alEntrar: (credencial: string) => void
  texto?: 'continue_with' | 'signup_with' | 'signin_with'
}) {
  const contenedor = useRef<HTMLDivElement>(null)
  const callback = useRef(alEntrar)
  const [error, setError] = useState(false)
  // siempre la última función, sin volver a dibujar el botón de Google
  useLayoutEffect(() => {
    callback.current = alEntrar
  })

  const clientId = clientIdGoogle()
  useEffect(() => {
    if (!clientId) return
    let vigente = true
    cargarGoogle().then((google) => {
      if (!vigente || !contenedor.current) return
      google.initialize({ client_id: clientId, callback: (r) => callback.current(r.credential), ux_mode: 'popup' })
      google.renderButton(contenedor.current, {
        theme: 'filled_black', size: 'large', shape: 'rectangular', text: texto, locale: 'es',
        width: Math.min(contenedor.current.offsetWidth || 320, 400),
      })
    }).catch(() => vigente && setError(true))
    return () => {
      vigente = false
    }
  }, [texto, clientId])

  if (!clientId) return null
  return (
    <div className="flex flex-col gap-1">
      {/* scheme-light: con la página en oscuro, el navegador le pinta fondo blanco al iframe de Google */}
      <div ref={contenedor} data-testid="boton-google" className="scheme-light w-full min-h-[44px] flex justify-center" />
      {error && <span role="alert" className="font-body-sm text-body-sm text-error">No se pudo cargar el botón de Google. Revisá la conexión.</span>}
    </div>
  )
}
