import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import { crearQueryClient } from './api/consultas'
import './index.css'
import { rutas } from './rutas'

// Se publicó una versión nueva y los archivos de la anterior ya no están: se recarga, una vez por minuto como mucho.
// Sin internet no: recargar perdería lo que falta mandar.
addEventListener('vite:preloadError', () => {
  if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem('recarga')) < 60_000) return
  sessionStorage.setItem('recarga', String(Date.now()))
  location.reload()
})

async function arrancar() {
  // Back simulado con datos de ejemplo: `npm run dev:mock`. En el build de producción esto no se incluye.
  if (import.meta.env.DEV && import.meta.env.MODE === 'mock') {
    const { iniciarMocks } = await import('./mocks/navegador')
    await iniciarMocks()
  }

  const queryClient = crearQueryClient()
  const router = createBrowserRouter(rutas)

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  )
}

void arrancar()
