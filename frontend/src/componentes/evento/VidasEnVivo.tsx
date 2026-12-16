// Las vidas de cada mesa de la ronda en juego, en la página pública de un evento en curso. Se
// actualiza cada 3 segundos (lo que tocan los jugadores en "Mi mesa").

import { useVivo } from '../../api/consultas'
import type { LadoMesa, MesaVivo } from '../../api/tipos'
import { Icono } from '../../ui/Icono'
import { RelojRonda } from './RelojRonda'
import { nombreRonda } from '../../torneo/evento'

export function VidasEnVivo({ eventoId }: { eventoId: number }) {
  const vivo = useVivo(eventoId)
  const datos = vivo.data
  if (!datos?.ronda || datos.mesas.length === 0) return null
  const etiqueta = datos.etiqueta && nombreRonda(datos.etiqueta)
  return (
    <section aria-label="Vidas en vivo" className="flex flex-col gap-space-sm p-space-md bg-surface-container-low border-l-[3px] border-primary-container">
      <div className="flex flex-wrap items-center justify-between gap-space-sm">
        <h2 className="flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface">
          <Icono nombre="favorite" className="text-primary-container" /> Vidas en vivo · {etiqueta}
        </h2>
        <RelojRonda reloj={datos.reloj} compacto />
      </div>
      <ul className="grid grid-cols-1 md:grid-cols-2 gap-space-xs">
        {datos.mesas.filter((m) => m.b !== null).map((m) => <Mesa key={m.a.jugadorId} mesa={m} />)}
      </ul>
    </section>
  )
}

function Mesa({ mesa }: { mesa: MesaVivo }) {
  const b = mesa.b!
  const nombre = mesa.mesa ? `Mesa ${mesa.mesa}` : 'Mesa'
  return (
    <li aria-label={nombre} className="flex flex-col gap-1 px-space-sm py-space-xs bg-surface-container-lowest">
      <div className="flex items-center justify-between font-label-sm text-label-sm uppercase tracking-widest text-outline">
        <span>{nombre}</span>
        {mesa.enJuego
          ? mesa.turnoAdicional !== null && <span className="text-secondary">Turno adicional {mesa.turnoAdicional}/6</span>
          : <span className="text-secondary">Terminada</span>}
      </div>
      <Lado lado={mesa.a} mesa={mesa} />
      <Lado lado={b} mesa={mesa} />
    </li>
  )
}

function Lado({ lado, mesa }: { lado: LadoMesa; mesa: MesaVivo }) {
  const gano = !mesa.enJuego && mesa.ganadorId === lado.jugadorId
  return (
    <div className="flex items-center justify-between gap-space-sm font-body-md text-body-md">
      <span className={gano ? 'text-on-surface font-semibold' : 'text-on-surface-variant'}>
        {lado.nombre} {gano && <Icono nombre="emoji_events" className="text-[16px] text-secondary" />}
      </span>
      <span className="flex items-center gap-space-sm">
        <span aria-label={`${lado.games} games`} className="flex gap-0.5">
          {[0, 1].map((i) => <span key={i} className={`w-2 h-2 rounded-full border border-secondary ${i < lado.games ? 'bg-secondary' : ''}`} />)}
        </span>
        {mesa.enJuego && (
          <span aria-label={`${lado.nombre}: ${lado.vidas} vidas`} className="w-10 text-right tabular-nums font-title-md text-title-md text-on-surface">{lado.vidas}</span>
        )}
      </span>
    </div>
  )
}
