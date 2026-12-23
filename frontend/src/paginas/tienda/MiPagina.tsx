// Panel de una tienda → Mi página: lo que ven los jugadores en /tiendas/:id, con la vista al lado. Solo la edita el dueño.
// Fotos del local no hay: lo decidió la liga.

import { useState, type FormEvent } from 'react'
import { useGuardarPagina, useMiPagina, useSubirMiLogo } from '../../api/consultas'
import type { DatosPagina, TiendaDetalle } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { ALERTA, AVISO, BOTON_CHICO, BOTON_PRINCIPAL, ENLACE, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Pestanas } from '../../ui/filtros'
import { enRangos, porDia, textoDias, textoHoras, type Rango } from '../../ui/horarios'
import { Icono } from '../../ui/Icono'
import { ArcoTienda } from '../../ui/LogoTienda'
import { linkGoogleMaps, linkWaze } from '../../ui/mapas'
import { DIAS, PROVINCIAS, redesDe, urlLogo } from '../../ui/tiendas'
import { Campo, clase, Selector } from './campos'
import { Falla } from './piezas'

type Textos = Omit<DatosPagina, 'horarios'>

const LEYENDA = 'pb-3.5 font-headline-sm text-2xl leading-[1.2] font-semibold'
const GRUPO = 'min-w-0 flex flex-col gap-4.5'
const PESO_LOGO = 300 * 1024

export function MiPagina() {
  useTitulo('Mi página')
  const pagina = useMiPagina()
  if (pagina.isPending) return <Cargando />
  if (pagina.isError) return <MensajeError error={pagina.error} reintentar={() => void pagina.refetch()} />
  return <Formulario tienda={pagina.data} />
}

const conProtocolo = (web: string) => (!web || /^https?:\/\//i.test(web) ? web : `https://${web}`)
/** También sirve pegar el link del perfil. */
const usuarioDeInstagram = (t: string) => t.trim().replace(/^.*instagram\.com\//, '').replace(/^@/, '').replace(/[/?].*$/, '')

function erroresDe(d: Textos, horarios: Rango[]) {
  const dias = porDia(horarios).map((h) => h.dia)
  return {
    nombre: d.nombre.trim() ? '' : 'Poné el nombre de la tienda.',
    direccion: d.direccion.trim() ? '' : 'Poné la dirección, así te encuentran en el mapa.',
    horarios: horarios.some((h) => !h.abre || !h.cierra) ? 'Completá a qué hora abrís y cerrás.'
      : horarios.some((h) => h.abre === h.cierra) ? 'La hora de cierre tiene que ser distinta a la de apertura.'
        : new Set(dias).size < dias.length ? 'Cada día puede estar en un solo horario.' : '',
    instagram: /\s/.test(d.instagram.trim()) ? 'Escribí solo el usuario, sin espacios.' : '',
    whatsapp: d.whatsapp.trim() && d.whatsapp.replace(/\D/g, '').length < 8 ? 'Le faltan números.' : '',
    web: d.web.trim() && !/^(https?:\/\/)?[^\s/]+\.[^\s]+$/i.test(d.web.trim()) ? 'Escribila así: tutienda.com.' : '',
  }
}

function Formulario({ tienda: t }: { tienda: TiendaDetalle }) {
  const [datos, setDatos] = useState<Textos>({
    nombre: t.nombre, presentacion: t.presentacion ?? '', direccion: t.direccion ?? '', provincia: t.provincia ?? PROVINCIAS[0],
    ciudad: t.ciudad ?? '', instagram: t.instagram ?? '', whatsapp: t.whatsapp ?? '', web: t.web ?? '',
  })
  const [horarios, setHorarios] = useState(() => enRangos(t.horarios))
  const [logo, setLogo] = useState<{ archivo: File; ver: string } | null>(null)
  const [errorLogo, setErrorLogo] = useState('')
  const [ver, setVer] = useState<'editar' | 'vista'>('editar')
  const [intento, setIntento] = useState(false)
  const guardar = useGuardarPagina()
  const subirLogo = useSubirMiLogo()
  const errores = erroresDe(datos, horarios)
  const hayMal = Object.values(errores).some(Boolean)
  const mal = (campo: keyof typeof errores) => (intento ? errores[campo] : '')
  const tocar = () => guardar.reset()
  const poner = (campo: keyof Textos) => (valor: string) => { tocar(); setDatos({ ...datos, [campo]: valor }) }
  const ponerHorario = (i: number, cambio: Partial<Rango>) => { tocar(); setHorarios(horarios.map((h, j) => (j === i ? { ...h, ...cambio } : h))) }
  const subido = logo?.ver ?? urlLogo(t)
  const textoLogo = subido || t.regla ? 'Cambiar logo' : 'Elegir logo'

  const elegirLogo = (archivo: File | undefined) => {
    if (!archivo) return
    if (archivo.size > PESO_LOGO) return setErrorLogo('El logo tiene que pesar menos de 300 KB.')
    setErrorLogo('')
    tocar()
    const lector = new FileReader()
    lector.onload = () => setLogo({ archivo, ver: lector.result as string })
    lector.readAsDataURL(archivo)
  }
  const enviar = async (e: FormEvent) => {
    e.preventDefault()
    setIntento(true)
    if (hayMal) return
    try {
      if (logo) {
        await subirLogo.mutateAsync(logo.archivo)
        setLogo(null)
      }
      await guardar.mutateAsync({ ...datos, instagram: usuarioDeInstagram(datos.instagram), web: conProtocolo(datos.web.trim()), horarios: porDia(horarios) })
      setIntento(false)
    } catch { /* lo muestra Falla */ }
  }
  const texto = (campo: keyof Textos & keyof typeof errores, etiqueta: string, resto: { maxLength: number; placeholder?: string; autoComplete?: string }) => (
    <Campo etiqueta={etiqueta}>
      {(id) => (
        <>
          <input id={id} value={datos[campo]} onChange={(e) => poner(campo)(e.target.value)} aria-invalid={!!mal(campo)} className={clase(!!mal(campo))} {...resto} />
          {mal(campo) && <span role="alert" className={ALERTA}>{mal(campo)}</span>}
        </>
      )}
    </Campo>
  )

  return (
    <div className="flex flex-col gap-5.5 lg:gap-8">
      <h1 className={TITULO}>Mi página</h1>
      <div className="lg:hidden">
        <Pestanas etiqueta="Qué ver" valor={ver} elegir={setVer} opciones={[{ valor: 'editar', texto: 'Editar' }, { valor: 'vista', texto: 'Así la ven' }]} />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,600px)_minmax(0,460px)] gap-9 lg:gap-18 items-start">
        <form aria-label="Mi página" noValidate onSubmit={(e) => void enviar(e)} className={`flex flex-col gap-9 ${ver === 'editar' ? '' : 'max-lg:hidden'}`}>
          <fieldset className={GRUPO}>
            <legend className={LEYENDA}>La tienda</legend>
            <div className="flex items-center gap-4.5">
              <ArcoTienda medida={{ arco: 'w-19 h-23', logo: 'h-13.5 w-13.5' }} regla={t.regla} subido={subido} />
              <span className="flex flex-col items-start gap-2">
                <span className="text-sm font-semibold">Logo</span>
                <label className={`${BOTON_CHICO} relative cursor-pointer focus-within:outline-2 focus-within:outline-primary`}>
                  {textoLogo}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { elegirLogo(e.target.files?.[0]); e.target.value = '' }} />
                </label>
                {errorLogo && <span role="alert" className={ALERTA}>{errorLogo}</span>}
              </span>
            </div>
            {texto('nombre', 'Nombre', { maxLength: 60, autoComplete: 'organization' })}
            <Campo etiqueta="Presentación">
              {(id) => <textarea id={id} rows={4} maxLength={1000} placeholder="Si hay bar, mesas libres, si prestan mazos…" value={datos.presentacion} onChange={(e) => poner('presentacion')(e.target.value)} className={clase(false, 'leading-[22px]')} />}
            </Campo>
          </fieldset>
          <fieldset className="min-w-0 flex flex-col gap-3.5">
            <legend className={LEYENDA}>Horarios</legend>
            {horarios.map((h, i) => (
              <div key={i} role="group" aria-label={`Horario ${i + 1}`} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_32px] items-center gap-x-2.5 gap-y-2 pb-3.5 border-b border-surface-container-highest text-[15px]">
                <Selector etiqueta="Desde qué día" valor={h.desde} cambiar={(desde) => ponerHorario(i, { desde })}>{DIAS.map((d) => <option key={d}>{d}</option>)}</Selector>
                a
                <Selector etiqueta="Hasta qué día" valor={h.hasta} cambiar={(hasta) => ponerHorario(i, { hasta })}>{DIAS.map((d) => <option key={d}>{d}</option>)}</Selector>
                <button type="button" aria-label={`Sacar el horario ${i + 1}`} onClick={() => { tocar(); setHorarios(horarios.filter((_, j) => j !== i)) }}
                  className="w-11 h-12 -ml-1.5 grid place-items-center text-on-surface-variant hover:text-on-surface"><Icono nombre="close" className="text-[20px]" /></button>
                <input type="time" aria-label="Abre" value={h.abre} onChange={(e) => ponerHorario(i, { abre: e.target.value })} className={clase(!!mal('horarios') && (!h.abre || h.abre === h.cierra))} />
                a
                <input type="time" aria-label="Cierra" value={h.cierra} onChange={(e) => ponerHorario(i, { cierra: e.target.value })} className={clase(!!mal('horarios') && (!h.cierra || h.abre === h.cierra))} />
              </div>
            ))}
            {mal('horarios') && <span role="alert" className={ALERTA}>{mal('horarios')}</span>}
            <button type="button" className={`${ENLACE} self-start`}
              onClick={() => { tocar(); setHorarios([...horarios, { abre: '', cierra: '', ...(horarios.length ? { desde: 'Sábado', hasta: 'Sábado' } : { desde: 'Lunes', hasta: 'Viernes' }) }]) }}>
              {horarios.length ? 'Agregar otro horario' : 'Agregar horario'}
            </button>
          </fieldset>
          <fieldset className={GRUPO}>
            <legend className={LEYENDA}>Dónde queda</legend>
            {texto('direccion', 'Dirección', { maxLength: 200, autoComplete: 'street-address' })}
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Provincia o país">
                {(id) => <Selector id={id} valor={datos.provincia} cambiar={poner('provincia')}>{PROVINCIAS.map((p) => <option key={p}>{p}</option>)}</Selector>}
              </Campo>
              <Campo etiqueta="Ciudad o barrio">
                {(id) => <input id={id} maxLength={80} value={datos.ciudad} onChange={(e) => poner('ciudad')(e.target.value)} className={clase(false)} />}
              </Campo>
            </div>
          </fieldset>
          <fieldset className={GRUPO}>
            <legend className={LEYENDA}>Contacto (opcional)</legend>
            {texto('instagram', 'Instagram', { maxLength: 100, placeholder: '@tutienda', autoComplete: 'off' })}
            <div className="flex flex-col gap-2">
              {texto('whatsapp', 'WhatsApp', { maxLength: 30, autoComplete: 'tel' })}
              <span className="text-[13px] leading-[18px] text-on-surface-variant">Si lo ponés, lo ven todos los jugadores.</span>
            </div>
            {texto('web', 'Página web', { maxLength: 190, autoComplete: 'url' })}
          </fieldset>
          <div className="flex flex-col gap-3">
            {intento && hayMal && <span role="alert" className="text-sm text-error">Revisá lo que está marcado en rojo.</span>}
            <button type="submit" disabled={guardar.isPending || subirLogo.isPending} className={`${BOTON_PRINCIPAL} md:self-start`}>Guardar cambios</button>
            <Falla error={subirLogo.error ?? guardar.error} />
            {guardar.isSuccess && <p role="status" className={AVISO}>Cambios guardados. Ya los ven los jugadores.</p>}
          </div>
        </form>
        <aside aria-label="Así la ven los jugadores" className={`flex flex-col gap-3 ${ver === 'vista' ? '' : 'max-lg:hidden'}`}>
          <span className="max-lg:hidden text-sm text-on-surface-variant">Así la ven los jugadores</span>
          <Vista tienda={{ ...t, ...datos, instagram: usuarioDeInstagram(datos.instagram), web: conProtocolo(datos.web.trim()) }} horarios={horarios} subido={subido} />
        </aside>
      </div>
    </div>
  )
}

function Vista({ tienda: t, horarios, subido }: { tienda: Textos & Pick<TiendaDetalle, 'regla'>; horarios: Rango[]; subido: string | null }) {
  const H3 = 'font-headline-sm text-[22px] leading-[1.2] font-semibold'
  const SECCION = 'flex flex-col gap-2.5'
  const P = 'text-[15px] leading-[22px] text-on-surface-variant break-words'
  const donde = [t.direccion.trim(), t.ciudad.trim(), t.provincia === 'Otra provincia' ? '' : t.provincia].filter(Boolean).join(', ')
  const conHora = horarios.filter((h) => h.abre && h.cierra)
  const redes = redesDe({ ...t, whatsapp: t.whatsapp.replace(/\D/g, '') })
  return (
    <div className="flex flex-col gap-7 lg:p-7 lg:bg-surface-container-lowest lg:border border-surface-container-highest">
      <div className="flex items-center gap-4.5">
        <ArcoTienda medida={{ arco: 'w-26 h-32', logo: 'h-18.5 w-18.5' }} regla={t.regla} subido={subido} />
        <div className="min-w-0 flex flex-col gap-1">
          <strong className="font-headline-md text-[32px] leading-[1.05] font-semibold break-words">{t.nombre.trim() || 'Tu tienda'}</strong>
          <span className={P}>{donde || 'Sin dirección'}</span>
        </div>
      </div>
      <section className={SECCION}><h3 className={H3}>Próximos eventos</h3><p className={P}>Tus eventos, tus ligas y los resultados se agregan solos.</p></section>
      {conHora.length > 0 && (
        <section className={SECCION}>
          <h3 className={H3}>Horarios</h3>
          <ul>
            {conHora.map((h, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-3 border-t border-surface-container-highest text-[15px] leading-5">
                <span className="font-semibold">{textoDias(h)}</span><span className="text-on-surface-variant datos">{textoHoras(h)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className={SECCION}>
        <h3 className={H3}>La tienda</h3>
        <p className={`${P} whitespace-pre-line`}>{t.presentacion.trim() || 'La tienda todavía no escribió su presentación.'}</p>
        {redes.length > 0 && <div className="flex flex-wrap gap-2">{redes.map(([n, ir]) => <a key={n} href={ir} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>{n}</a>)}</div>}
      </section>
      {t.direccion.trim() && (
        <section className={SECCION}>
          <h3 className={H3}>Cómo llegar</h3>
          <p className={P}>{donde}</p>
          <div className="flex flex-wrap gap-2">
            <a href={linkGoogleMaps(donde)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Google Maps</a>
            <a href={linkWaze(donde)} target="_blank" rel="noopener noreferrer" className={BOTON_CHICO}>Waze</a>
          </div>
        </section>
      )}
    </div>
  )
}
