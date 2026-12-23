// Carrusel del inicio: links del circuito. Avanza solo y se frena con el mouse o el foco encima.

import { useEffect, useRef, useState } from 'react'
import { Icono } from '../ui/Icono'

const DESTACADOS = [
  { tema: 'Nota de desarrollo', titulo: 'La última nota de desarrollo', texto: 'Lo nuevo del circuito, contado por el equipo de Lairen.',
    boton: 'Leer la nota', url: 'https://lairentcg.com.ar/noticias/7mBuRyLK55tDPxeYMN9Th7',
    fondo: 'bg-[radial-gradient(80%_120%_at_80%_20%,#5a4314,#1d180d_75%)]' },
  { tema: 'Estadísticas', titulo: 'Estadísticas de torneos', texto: 'Mazos, resultados y tendencias de cada torneo, en Deckero.',
    boton: 'Ver estadísticas', url: 'https://app.deckero.com/analytics',
    fondo: 'bg-[radial-gradient(80%_120%_at_80%_20%,#213a3a,#12191b_75%)]' },
  { tema: 'Noticias', titulo: 'Noticias de Lairen', texto: 'Todo lo que pasa en el circuito, en un solo lugar.',
    boton: 'Ver noticias', url: 'https://lairentcg.com.ar/noticias',
    fondo: 'bg-[radial-gradient(80%_120%_at_80%_20%,#4a2a2a,#1b1214_75%)]' },
  { tema: 'Mercado', titulo: 'Finder, el mercado', texto: 'Buscá las cartas que te faltan y vendé las que te sobran.',
    boton: 'Ir a Finder', url: 'https://finder.deckero.com/',
    fondo: 'bg-[radial-gradient(80%_120%_at_80%_20%,#2e2a4a,#15141d_75%)]' },
]
const FLECHA = 'w-11 h-11 grid place-items-center border border-secondary/40 bg-surface-container-lowest/50 text-on-surface hover:border-secondary'

export function Destacados() {
  const [actual, setActual] = useState(0)
  const [pausa, setPausa] = useState(false)
  const toque = useRef(0)
  const mover = (pasos: number) => setActual((i) => (i + pasos + DESTACADOS.length) % DESTACADOS.length)

  useEffect(() => {
    if (pausa || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const reloj = setInterval(() => setActual((i) => (i + 1) % DESTACADOS.length), 6000)
    return () => clearInterval(reloj)
  }, [pausa])

  const d = DESTACADOS[actual]
  return (
    <section aria-roledescription="carrusel" aria-label="Destacados" className="contenedor pt-4 md:pt-7"
      onTouchStart={(e) => { toque.current = e.touches[0].clientX }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - toque.current; if (Math.abs(d) >= 40) mover(d < 0 ? 1 : -1) }}
      onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} onFocus={() => setPausa(true)} onBlur={() => setPausa(false)}>
      <div className={`min-h-75 md:min-h-85 flex flex-col justify-end md:justify-center gap-4 md:gap-5 p-5 md:p-11 border border-secondary/25 ${d.fondo}`}>
        <div aria-live={pausa ? 'polite' : 'off'} className="flex flex-col gap-space-sm">
          <span className="font-body-md text-body-md font-semibold text-primary">{d.tema} <span className="font-normal text-outline">· {actual + 1} de {DESTACADOS.length}</span></span>
          <h2 className="max-w-105 font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">{d.titulo}</h2>
          <p className="font-body-lg text-body-lg text-on-surface-variant max-w-xl">{d.texto}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-space-sm">
          <a href={d.url} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center min-h-11 px-5 bg-secondary text-on-secondary hover:bg-secondary-fixed font-label-md text-label-md uppercase tracking-wider">
            {d.boton}
          </a>
          <div className="hidden md:flex gap-2">
            <button type="button" aria-label="Anterior" onClick={() => mover(-1)} className={FLECHA}><Icono nombre="chevron_left" /></button>
            <button type="button" aria-label="Siguiente" onClick={() => mover(1)} className={FLECHA}><Icono nombre="chevron_right" /></button>
          </div>
        </div>
        <div role="group" aria-label="Elegir destacado" className="flex gap-1.5 -my-3">
          {DESTACADOS.map((x, i) => (
            <button key={x.titulo} type="button" aria-label={x.titulo} aria-current={i === actual} onClick={() => setActual(i)} className="w-11 h-11 grid place-items-center">
              <span className={`w-8 h-[3px] ${i === actual ? 'bg-primary' : 'bg-on-surface/35'}`} />
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
