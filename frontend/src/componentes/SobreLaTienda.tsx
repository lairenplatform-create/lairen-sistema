// Lo que la tienda cuenta en su página (B4): horarios, presentación y contacto. Lo edita su dueño en "Mi página".

import type { Horario, TiendaDetalle } from '../api/tipos'
import { Icono } from '../ui/Icono'

const hora = (h: string) => h.slice(0, 5)

/** "19:00 a 23:00", o "desde las 19:00" si no dice hasta cuándo. */
const textoHorario = (h: Horario) => (h.hasta ? `${hora(h.desde)} a ${hora(h.hasta)}` : `desde las ${hora(h.desde)}`)

export function SobreLaTienda({ tienda: t }: { tienda: TiendaDetalle }) {
  const contacto = t.instagram || t.whatsapp || t.web
  if (!t.horarios.length && !t.presentacion && !contacto) return null
  const enlace = 'flex items-center gap-2 font-body-md text-body-md text-secondary hover:underline break-all'

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
      {t.horarios.length > 0 && (
        <section aria-label="Horarios" className="bg-surface-container-low p-space-md">
          <h2 className="font-label-sm text-label-sm uppercase tracking-widest text-outline mb-space-sm">Horarios</h2>
          <dl className="flex flex-col gap-1">
            {t.horarios.map((h) => (
              <div key={h.dia} className="flex justify-between gap-space-sm">
                <dt className="font-body-md text-body-md text-on-surface">{h.dia}</dt>
                <dd className="font-body-md text-body-md text-on-surface-variant">{textoHorario(h)}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {t.presentacion && (
        <section aria-label="La tienda" className="bg-surface-container-low p-space-md md:col-span-2 md:row-span-2">
          <h2 className="font-label-sm text-label-sm uppercase tracking-widest text-outline mb-space-sm">La tienda</h2>
          <p className="font-body-md text-body-md text-on-surface whitespace-pre-line">{t.presentacion}</p>
        </section>
      )}
      {contacto && (
        <section aria-label="Contacto" className="bg-surface-container-low p-space-md flex flex-col gap-2">
          <h2 className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Contacto</h2>
          {t.instagram && (
            <a href={`https://instagram.com/${t.instagram}`} target="_blank" rel="noopener noreferrer" className={enlace}>
              <Icono nombre="photo_camera" className="text-[18px]" /> @{t.instagram}
            </a>
          )}
          {t.whatsapp && (
            <a href={`https://wa.me/${t.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className={enlace}>
              <Icono nombre="chat" className="text-[18px]" /> {t.whatsapp}
            </a>
          )}
          {t.web && (
            <a href={t.web} target="_blank" rel="noopener noreferrer" className={enlace}>
              <Icono nombre="language" className="text-[18px]" /> {t.web.replace(/^https?:\/\//, '')}
            </a>
          )}
        </section>
      )}
    </div>
  )
}
