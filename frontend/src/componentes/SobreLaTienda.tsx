// Lo que la tienda cuenta en su página (B4): cómo llegar, horarios, presentación y redes. Lo edita su dueño en "Mi página".

import type { TiendaDetalle } from '../api/tipos'
import { BOTON_CHICO } from '../ui/clases'
import { enRangos, textoDias, textoHoras } from '../ui/horarios'
import { linkGoogleMaps, linkWaze } from '../ui/mapas'
import { dondeQueda, redesDe } from '../ui/tiendas'

const TITULO = 'pb-3 md:pb-4 font-headline-md text-[22px] md:text-[28px] leading-8 font-semibold text-on-surface'

export function SobreLaTienda({ tienda: t }: { tienda: TiendaDetalle }) {
  const redes = redesDe(t)
  const buscar = [t.direccion, t.ciudad, t.provincia].filter(Boolean).join(', ')

  return (
    <div className="flex flex-col gap-8 md:gap-9">
      <section aria-label="Cómo llegar">
        <h2 className={TITULO}>Cómo llegar</h2>
        <div className="flex flex-col gap-3.5 p-4 md:p-5.5 bg-surface-container-low">
          {t.direccion ? (
            <>
              <span className="font-headline-sm text-[22px] md:text-2xl leading-7 font-semibold text-on-surface">{dondeQueda(t)}</span>
              <div className="flex flex-wrap gap-2">
                <a href={linkGoogleMaps(buscar)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Google Maps</a>
                <a href={linkWaze(buscar)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Waze</a>
              </div>
            </>
          ) : <span className="text-[15px] text-on-surface-variant">La tienda todavía no cargó la dirección.</span>}
        </div>
      </section>
      {t.horarios.length > 0 && (
        <section aria-label="Horarios">
          <h2 className={TITULO}>Horarios</h2>
          <dl>
            {enRangos(t.horarios).map((h) => (
              <div key={h.desde} className="flex justify-between gap-4 py-3 border-t border-surface-container-highest text-[15px]">
                <dt className="font-semibold text-on-surface">{textoDias(h)}</dt>
                <dd className="text-on-surface-variant datos">{textoHoras(h)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <section aria-label="La tienda">
        <h2 className={TITULO}>La tienda</h2>
        <p className="text-[15px] leading-[22px] text-on-surface-variant whitespace-pre-line">{t.presentacion ?? 'La tienda todavía no escribió su presentación.'}</p>
        {redes.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-4">
            {redes.map(([nombre, ir]) => <a key={nombre} href={ir} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>{nombre}</a>)}
          </div>
        )}
      </section>
    </div>
  )
}
