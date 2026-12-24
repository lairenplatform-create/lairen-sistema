import { ScrollRestoration } from 'react-router'
import { BarraInferior } from './BarraInferior'
import { Footer } from './Footer'
import { Header } from './Header'
import { Pantalla } from './Pantalla'
import { useModosAlDia } from '../api/useSesion'

/** Marco de todas las pantallas públicas: header fijo, contenido, footer y barra inferior en mobile. */
export function LayoutPublico() {
  useModosAlDia()
  return (
    <div className="min-h-dvh flex flex-col">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] bg-primary-container text-on-primary px-space-md py-space-sm">
        Saltar al contenido
      </a>
      <Header />
      {/* pt: alto del header (h-16 mobile, h-20 desktop). El pb del footer deja lugar a la barra inferior. */}
      <main id="contenido" className="flex-1 w-full pt-16 md:pt-20 bg-[radial-gradient(60%_420px_at_30%_80px,#241c0d,#131318)]">
        <Pantalla />
      </main>
      <div className="pb-16 lg:pb-0">
        <Footer />
      </div>
      <BarraInferior />
      <ScrollRestoration />
    </div>
  )
}
