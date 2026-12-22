// Carrusel del inicio: links del circuito. Avanza solo y se frena con el mouse o el foco encima.

import { useEffect, useState } from 'react'
import { Icono } from '../ui/Icono'

const DESTACADOS = [
  { tema: 'Nota de desarrollo', titulo: 'La última nota de desarrollo', texto: 'Lo nuevo del circuito, contado por el equipo de Lairen.',
    boton: 'Leer la nota', url: 'https://lairentcg.com.ar/noticias/7mBuRyLK55tDPxeYMN9Th7', imagen: '/destacados/nota.webp',
    foco: 'object-[92%_50%]' },
  { tema: 'Estadísticas', titulo: 'Estadísticas de torneos', texto: 'Mazos, resultados y tendencias de cada torneo, en Deckero.',
    boton: 'Ver estadísticas', url: 'https://app.deckero.com/analytics', imagen: '/destacados/estadisticas.webp',
    foco: 'object-[56%_50%]' },
  { tema: 'Mercado', titulo: 'Finder, el mercado', texto: 'Buscá las cartas que te faltan y vendé las que te sobran.',
    boton: 'Ir a Finder', url: 'https://finder.deckero.com/', imagen: '/destacados/finder.webp',
    foco: 'object-[72%_50%]' },
]
const FLECHA = 'w-11 h-11 grid place-items-center border border-secondary/40 bg-surface-container-lowest/50 text-on-surface hover:border-secondary'

export function Destacados() {
  const [actual, setActual] = useState(0)
  const [pausa, setPausa] = useState(false)
  const mover = (pasos: number) => setActual((i) => (i + pasos + DESTACADOS.length) % DESTACADOS.length)

  useEffect(() => {
    if (pausa || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const reloj = setInterval(() => setActual((i) => (i + 1) % DESTACADOS.length), 6000)
    return () => clearInterval(reloj)
  }, [pausa])

  const d = DESTACADOS[actual]
  return (
    <section aria-roledescription="carrusel" aria-label="Destacados" className="contenedor pt-space-lg"
      onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} onFocus={() => setPausa(true)} onBlur={() => setPausa(false)}>
      <div className="relative overflow-hidden min-h-[480px] md:min-h-[380px] flex flex-col justify-end gap-space-md p-space-md md:p-space-xl border border-secondary/25 bg-surface-container-lowest">
        {/* la imagen llena el recuadro; en el celular `foco` elige qué parte se ve */}
        <img key={d.imagen} src={d.imagen} alt="" className={`absolute inset-0 w-full h-full object-cover md:object-right ${d.foco}`} />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#0c0a08] from-35% via-[#0c0a08]/70 via-55% to-transparent to-85% md:bg-gradient-to-r md:from-15% md:via-40% md:to-60%" />
        <div aria-live={pausa ? 'polite' : 'off'} className="relative flex flex-col gap-space-sm md:max-w-[55%]">
          <span className="font-body-md text-body-md text-secondary">{d.tema} <span className="text-outline">· {actual + 1} de {DESTACADOS.length}</span></span>
          <h2 className="font-headline-lg-mobile text-headline-lg-mobile md:font-display-hero md:text-display-hero text-on-surface">{d.titulo}</h2>
          <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl">{d.texto}</p>
        </div>
        <div className="relative flex flex-wrap items-center gap-space-sm">
          <a href={d.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center min-h-11 px-5 bg-secondary text-on-secondary hover:bg-secondary-fixed font-label-md text-label-md uppercase tracking-wider">
            {d.boton}
          </a>
          <div className="flex gap-2">
            <button type="button" aria-label="Anterior" onClick={() => mover(-1)} className={FLECHA}><Icono nombre="chevron_left" /></button>
            <button type="button" aria-label="Siguiente" onClick={() => mover(1)} className={FLECHA}><Icono nombre="chevron_right" /></button>
          </div>
        </div>
        <span aria-hidden="true" className="flex gap-4">
          {DESTACADOS.map((x, i) => <span key={x.titulo} className={`w-8 h-[3px] ${i === actual ? 'bg-secondary' : 'bg-outline/60'}`} />)}
        </span>
      </div>
    </section>
  )
}
