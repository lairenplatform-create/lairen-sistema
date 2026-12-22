// La rueda de vidas de la partida: 20 arcos por jugador alrededor de un óvalo, los que quedan llenos. Los números
// y el reloj van encima, en children. Acostada (compu y "Mi partida") o parada (la partida en el celular).

import type { ReactNode } from 'react'

const VIDAS = 20
const ORO = '#fcc060'
const MARFIL = '#eadfca'

interface Marco { ancho: number; alto: number; afuera: [number, number]; banda: [number, number]; base: [number, number]; centro: [number, number]; arco: [number, number]; margen: number; sol: number }
const ACOSTADA: Marco = { ancho: 1240, alto: 560, afuera: [580, 278], banda: [545, 243], base: [488, 186], centro: [478, 176], arco: [17, 50], margen: 70, sol: 21 }
const PARADA: Marco = { ancho: 390, alto: 560, afuera: [192, 277], banda: [166, 251], base: [127, 212], centro: [117, 202], arco: [8.5, 32], margen: 39, sol: 13.4 }

/** `n` puntos a la misma distancia sobre media elipse (de `desde` a `desde` + 180°), dejando `margen` en cada punta. */
function repartir([rx, ry]: [number, number], n: number, desde: number, sentido: 1 | -1, margen: number) {
  const PASOS = 720
  const punto = (i: number) => {
    const t = desde + (sentido * Math.PI * i) / PASOS
    return { x: rx * Math.cos(t), y: ry * Math.sin(t) }
  }
  const largo = [0]
  for (let i = 1; i <= PASOS; i++) {
    const [a, b] = [punto(i - 1), punto(i)]
    largo.push(largo[i - 1] + Math.hypot(b.x - a.x, b.y - a.y))
  }
  return Array.from({ length: n }, (_, k) => {
    const meta = margen + (k * (largo[PASOS] - 2 * margen)) / (n - 1)
    const { x, y } = punto(largo.findIndex((l) => l >= meta))
    return { x, y, giro: (Math.atan2(x / rx ** 2, -y / ry ** 2) * 180) / Math.PI }
  })
}

function lados(m: Marco, parada: boolean) {
  // acostada: los dos arrancan arriba y bajan, el rival por la izquierda; parada: arrancan a la izquierda, el rival por arriba
  const desde = parada ? Math.PI : -Math.PI / 2
  const chicos = repartir(m.afuera.map((r, i) => (r + m.banda[i]) / 2 - (parada ? 8 : 13)) as [number, number], 36, desde, 1, parada ? 14 : 18)
  return {
    rival: repartir(m.base, VIDAS, desde, parada ? 1 : -1, m.margen),
    yo: repartir(m.base, VIDAS, desde, parada ? -1 : 1, m.margen),
    adorno: [...chicos, ...chicos.map((p) => ({ x: -p.x, y: -p.y, giro: p.giro + 180 }))],
  }
}
const PUNTOS = { acostada: lados(ACOSTADA, false), parada: lados(PARADA, true) }

/** Un arco apoyado en el (0,0) que apunta para arriba. */
const arco = (r: number, alto: number) => `M${-r} 0V${-(alto - r)}A${r} ${r} 0 0 1 ${r} ${-(alto - r)}V0Z`

export function Rueda({ yo, rival, parada = false, className = '', children }: {
  yo: number
  rival: number
  parada?: boolean
  className?: string
  children?: ReactNode
}) {
  const m = parada ? PARADA : ACOSTADA
  const puntos = parada ? PUNTOS.parada : PUNTOS.acostada
  const elipse = ([rx, ry]: [number, number], resto: object) => <ellipse rx={rx} ry={ry} {...resto} />
  const vidas = (lista: typeof puntos.yo, cuantas: number, color: string) => lista.map((p, i) => (
    <path key={i} d={arco(...m.arco)} transform={`translate(${p.x} ${p.y}) rotate(${p.giro})`} strokeOpacity={0.55} stroke={color}
      fill={i < cuantas ? color : '#1b1b20'} className="transition-[fill] duration-300" />
  ))
  const soles = parada ? [[-143, 0], [143, 0]] : [[0, -211], [0, 211]]
  const id = parada ? 'brillo-parada' : 'brillo-acostada'
  return (
    <div className={`relative ${className}`}>
      <svg aria-hidden="true" viewBox={`${-m.ancho / 2} ${-m.alto / 2} ${m.ancho} ${m.alto}`} className="block w-full">
        <defs>
          <radialGradient id={id}>
            <stop offset="0" stopColor="#7a5a24" /><stop offset="0.62" stopColor="#4b3614" /><stop offset="1" stopColor="#241a0b" />
          </radialGradient>
        </defs>
        {elipse(m.afuera, { fill: '#0e0e13', stroke: ORO, strokeWidth: 1.6 })}
        {puntos.adorno.map((p, i) => (
          <path key={i} d={parada ? arco(4.5, 15) : arco(7.5, 24)} transform={`translate(${p.x} ${p.y}) rotate(${p.giro})`} fill="#0a0a0d" stroke={ORO} strokeOpacity={0.35} />
        ))}
        {elipse(m.banda, { fill: '#17151a', stroke: ORO, strokeWidth: 1.2 })}
        {vidas(puntos.rival, rival, MARFIL)}
        {vidas(puntos.yo, yo, ORO)}
        {elipse(m.centro, { fill: `url(#${id})`, stroke: ORO, strokeWidth: 1.6 })}
        {[0.9, 0.78].map((k) => <g key={k}>{elipse([m.centro[0] * k, m.centro[1] * k], { fill: 'none', stroke: ORO, strokeOpacity: 0.14 })}</g>)}
        {soles.map(([x, y]) => (
          <g key={`${x} ${y}`} stroke={ORO}>
            <circle cx={x} cy={y} r={m.sol} fill="#131318" strokeWidth={1.2} />
            <circle cx={x} cy={y} r={m.sol * 0.36} fill={ORO} />
          </g>
        ))}
      </svg>
      <div className="absolute inset-0">{children}</div>
    </div>
  )
}
