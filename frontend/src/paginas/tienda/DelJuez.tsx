// Lo que hizo el juez, para la tienda: las sanciones (B13) y los premios que sumó, que la tienda puede sacar para
// corregir, también con el evento terminado (B12). Sin nada para mostrar, no aparece.

import { useEvento, usePremioJuez } from '../../api/consultas'
import type { Rondas } from '../../api/tipos'
import { usePuede } from '../../api/useSesion'
import { nombreRonda, paraQuien } from '../../torneo/evento'
import { ENLACE, SUBTITULO } from '../../ui/clases'
import { Falla } from './piezas'

const FILA = 'flex items-center justify-between gap-4 py-2.5 border-t border-surface-container-highest text-[15px] leading-[21px]'

export function DelJuez({ datos }: { datos: Rondas }) {
  const { evento, sanciones } = datos
  const premios = useEvento(evento.id).data?.premios.filter((p) => p.delJuez) ?? []
  const cambiar = usePremioJuez(evento.id)
  const corrige = usePuede('EVENTOS')
  return (
    <div className="max-w-[820px] flex flex-col gap-7 empty:hidden">
      {sanciones.length > 0 && (
        <section aria-label="Sanciones" className="flex flex-col gap-3.5">
          <h2 className={SUBTITULO}>Sanciones</h2>
          <ul>
            {sanciones.map((s) => (
              <li key={s.id} className={FILA}>
                <span className="min-w-0">
                  <strong className="block font-semibold break-words">{s.jugador}</strong>
                  <span className="block break-words text-on-surface-variant">{s.motivo}</span>
                </span>
                <span className="flex-none text-right text-primary-fixed">{s.texto}
                  {s.ronda !== null && <span className="block text-[13px] leading-[18px] text-outline">{nombreRonda(datos.rondas.find((r) => r.ronda === s.ronda)?.etiqueta ?? String(s.ronda))}</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {premios.length > 0 && (
        <section aria-label="Premios que sumó el juez" className="flex flex-col gap-3.5">
          <h2 className={SUBTITULO}>Premios que sumó el juez</h2>
          <ul>
            {premios.map((p) => (
              <li key={p.id} className={FILA}>
                <span className="min-w-0 break-words"><strong className="font-semibold text-primary">{paraQuien(p)}</strong> {p.descripcion}{p.jugador && `, ${p.jugador}`}</span>
                {corrige && <button type="button" disabled={cambiar.isPending} aria-label={`Quitar ${p.descripcion}`} className={`${ENLACE} flex-none`}
                  onClick={() => cambiar.mutate({ quitar: p.id })}>Quitar</button>}
              </li>
            ))}
          </ul>
          <Falla error={cambiar.error} />
        </section>
      )}
    </div>
  )
}
