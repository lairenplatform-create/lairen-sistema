// Lo que la tienda cuenta en su página (B4): cómo llegar, horarios, presentación y redes. Lo edita su dueño en "Mi página".

import type { Horario, TiendaDetalle } from '../api/tipos'
import { BOTON_CHICO } from '../ui/clases'
import { linkGoogleMaps, linkWaze } from '../ui/mapas'
import { DIAS, dondeQueda } from '../ui/tiendas'

const hora = (h: string) => h.slice(0, 5)

/** "19:00 a 23:00", o "desde las 19:00" si no dice hasta cuándo. */
const textoHorario = (h: Horario) => (h.hasta ? `${hora(h.desde)} a ${hora(h.hasta)}` : `desde las ${hora(h.desde)}`)

/** Junta los días seguidos con el mismo horario: "Lunes a viernes", "Sábado y domingo". */
function agrupar(horarios: Horario[]) {
  const grupos: { dias: string[]; texto: string }[] = []
  for (const h of horarios) {
    const g = grupos.at(-1)
    const texto = textoHorario(h)
    if (g && g.texto === texto && DIAS.indexOf(h.dia) === DIAS.indexOf(g.dias.at(-1)!) + 1) g.dias.push(h.dia)
    else grupos.push({ dias: [h.dia], texto })
  }
  return grupos.map(({ dias, texto }) => ({ texto,
    dias: dias.length === 1 ? dias[0] : `${dias[0]} ${dias.length === 2 ? 'y' : 'a'} ${dias.at(-1)!.toLowerCase()}` }))
}

/** wa.me necesita el código del país: sin él se toma el de la tienda. */
function linkWhatsapp(whatsapp: string, provincia: string | null) {
  const numero = whatsapp.replace(/\D/g, '')
  return `https://wa.me/${/^(54|598)/.test(numero) ? numero : (provincia === 'Uruguay' ? '598' : '549') + numero.replace(/^0/, '')}`
}

const TITULO = 'pb-3 md:pb-4 font-headline-md text-[22px] md:text-[28px] leading-8 font-semibold text-on-surface'

export function SobreLaTienda({ tienda: t }: { tienda: TiendaDetalle }) {
  const redes = [
    t.instagram && ['Instagram', `https://instagram.com/${t.instagram}`],
    t.whatsapp && ['WhatsApp', linkWhatsapp(t.whatsapp, t.provincia)],
    t.web && ['Página web', t.web],
  ].filter((r): r is string[] => !!r)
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
            {agrupar(t.horarios).map((h) => (
              <div key={h.dias} className="flex justify-between gap-4 py-3 border-t border-surface-container-highest text-[15px]">
                <dt className="font-semibold text-on-surface">{h.dias}</dt>
                <dd className="text-on-surface-variant datos">{h.texto}</dd>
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
