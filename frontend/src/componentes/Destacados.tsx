// Carrusel del inicio: links del circuito. Avanza solo y se frena con el mouse o el foco encima.

import { useEffect, useState } from 'react'
import { Icono } from '../ui/Icono'

const DESTACADOS = [
  { tema: 'Nota de desarrollo', titulo: 'La última nota de desarrollo', texto: 'Lo nuevo del circuito, contado por el equipo de Lairen.',
    boton: 'Leer la nota', url: 'https://lairentcg.com.ar/noticias/7mBuRyLK55tDPxeYMN9Th7', imagen: '/destacados/nota.webp',
    fondo: 'bg-[radial-gradient(70%_130%_at_10%_0%,#4a3313,#0d0907_70%)]' },
  { tema: 'Estadísticas', titulo: 'Estadísticas de torneos', texto: 'Mazos, resultados y tendencias de cada torneo, en Deckero.',
    boton: 'Ver estadísticas', url: 'https://app.deckero.com/analytics', imagen: '/destacados/estadisticas.webp',
    fondo: 'bg-[radial-gradient(80%_120%_at_80%_20%,#213a3a,#12191b_75%)]' },
  { tema: 'Mercado', titulo: 'Finder, el mercado', texto: 'Buscá las cartas que te faltan y vendé las que te sobran.',
    boton: 'Ir a Finder', url: 'https://finder.deckero.com/', imagen: '/destacados/finder.webp',
    fondo: 'bg-[radial-gradient(80%_120%_at_80%_20%,#2e2a4a,#15141d_75%)]' },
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
      <div className={`relative overflow-hidden min-h-80 md:min-h-[380px] pt-60 flex flex-col justify-end gap-space-md p-space-md md:p-space-xl border border-secondary/25 ${d.fondo}`}>
        <img key={d.imagen} src={d.imagen} alt="" className="absolute right-0 md:right-10 top-0 h-60 w-full object-contain md:h-full md:w-1/2 md:object-right" />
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
