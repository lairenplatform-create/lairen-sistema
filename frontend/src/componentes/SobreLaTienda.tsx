// Lo que la tienda cuenta en su página (B4): horarios, presentación y contacto. Lo edita su dueño en "Mi página".

import type { Horario, TiendaDetalle } from '../api/tipos'
import { BOTON_CHICO } from '../ui/clases'
import { Icono } from '../ui/Icono'
import { linkGoogleMaps, linkWaze } from '../ui/mapas'

const hora = (h: string) => h.slice(0, 5)

/** "19:00 a 23:00", o "desde las 19:00" si no dice hasta cuándo. */
const textoHorario = (h: Horario) => (h.hasta ? `${hora(h.desde)} a ${hora(h.hasta)}` : `desde las ${hora(h.desde)}`)

const TITULO = 'pb-4 font-headline-md text-[28px] leading-8 font-semibold text-on-surface'

export function SobreLaTienda({ tienda: t }: { tienda: TiendaDetalle }) {
  const contacto = t.instagram || t.whatsapp || t.web

  return (
    <div className="flex flex-col gap-space-xl">
      {t.direccion && (
        <section aria-label="Cómo llegar">
          <h2 className={TITULO}>Cómo llegar</h2>
          <div className="flex flex-col gap-3.5 p-5.5 bg-surface-container-low">
            <span className="font-headline-sm text-2xl leading-7 font-semibold text-on-surface">{t.direccion}</span>
            <div className="flex flex-wrap gap-2">
              <a href={linkGoogleMaps(t.direccion)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Google Maps</a>
              <a href={linkWaze(t.direccion)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Waze</a>
            </div>
          </div>
        </section>
      )}
      {t.horarios.length > 0 && (
        <section aria-label="Horarios">
          <h2 className={TITULO}>Horarios</h2>
          <dl>
            {t.horarios.map((h) => (
              <div key={h.dia} className="flex justify-between gap-4 py-3 border-t border-surface-container-highest text-[15px]">
                <dt className="font-semibold text-on-surface">{h.dia}</dt>
                <dd className="text-on-surface-variant datos">{textoHorario(h)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {t.presentacion && (
        <section aria-label="La tienda">
          <h2 className={TITULO}>La tienda</h2>
          <p className="text-[15px] leading-[22px] text-on-surface-variant whitespace-pre-line">{t.presentacion}</p>
        </section>
      )}
      {contacto && (
        <section aria-label="Contacto" className="flex flex-wrap gap-2">
          {t.instagram && <a href={`https://instagram.com/${t.instagram}`} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}><Icono nombre="photo_camera" className="text-[18px]" /> @{t.instagram}</a>}
          {t.whatsapp && <a href={`https://wa.me/${t.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}><Icono nombre="chat" className="text-[18px]" /> {t.whatsapp}</a>}
          {t.web && <a href={t.web} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}><Icono nombre="language" className="text-[18px]" /> {t.web.replace(/^https?:\/\//, '')}</a>}
        </section>
      )}
    </div>
  )
}
