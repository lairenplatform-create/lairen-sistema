// Panel de una tienda → Mi página (B4): lo que ven los jugadores en /tiendas/:id. Solo la edita el dueño.
// Cada día que juega va con su horario; el logo lo sube el dueño acá (o el admin) y fotos del local no hay.

import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useGuardarPagina, useMiPagina, useSubirMiLogo } from '../../api/consultas'
import type { DatosPagina, TiendaDetalle } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { BOTON_SECUNDARIO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { LogoTienda } from '../../ui/LogoTienda'
import { DIAS, PROVINCIAS, urlLogo } from '../../ui/tiendas'
import { botonChico, claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, type Resultado } from './piezas'

type Horarios = DatosPagina['horarios']

/** Lo que manda el back, como lo edita el formulario (horas "HH:mm", vacíos en lugar de null). */
const aFormulario = (t: TiendaDetalle): DatosPagina => ({
  presentacion: t.presentacion ?? '',
  // las del torneo o las recién aprobadas tienen días sin horario: arrancan a las 19
  horarios: t.horarios.length
    ? t.horarios.map((h) => ({ dia: h.dia, desde: h.desde.slice(0, 5), hasta: h.hasta?.slice(0, 5) ?? null }))
    : (t.diaJuego?.split(', ') ?? []).filter((d) => DIAS.includes(d)).map((dia) => ({ dia, desde: '19:00', hasta: null })),
  direccion: t.direccion ?? '',
  provincia: t.provincia ?? PROVINCIAS[0],
  ciudad: t.ciudad ?? '',
  instagram: t.instagram ?? '',
  whatsapp: t.whatsapp ?? '',
  web: t.web ?? '',
})

export function TiendaPagina() {
  const pagina = useMiPagina()
  useTitulo(`${pagina.data?.nombre ?? 'Tienda'} · Mi página`)
  if (pagina.isPending) return <Cargando />
  if (pagina.isError) return <MensajeError error={pagina.error} reintentar={() => void pagina.refetch()} />
  return <Formulario tienda={pagina.data} />
}

function Formulario({ tienda }: { tienda: TiendaDetalle }) {
  const [datos, setDatos] = useState(() => aFormulario(tienda))
  const [resultado, setResultado] = useState<Resultado>(null)
  const guardar = useGuardarPagina()
  const subirLogo = useSubirMiLogo()
  const logo = (archivo: File | undefined) => archivo && subirLogo.mutate(archivo, {
    onSuccess: () => setResultado({ tipo: 'ok', texto: 'Logo nuevo. Ya lo ven los jugadores.' }),
    onError: (error) => setResultado({ tipo: 'error', error }),
  })
  const cambiar = (campo: keyof DatosPagina) => (e: { target: { value: string } }) => setDatos({ ...datos, [campo]: e.target.value })

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    guardar.mutate(datos, {
      onSuccess: () => setResultado({ tipo: 'ok', texto: 'Cambios guardados. Ya los ven los jugadores.' }),
      onError: (error) => setResultado({ tipo: 'error', error }),
    })
  }

  return (
    <div className="flex flex-col gap-space-lg">
      <CabeceraAdmin titulo="Mi página" acciones={<Link to={`/tiendas/${tienda.id}`} className={BOTON_SECUNDARIO}>Ver mi página</Link>} />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px] gap-space-xl lg:gap-14 items-start">
      <form onSubmit={enviar} aria-label="Mi página" className="flex flex-col gap-space-xl min-w-0">
        <Seccion titulo="La tienda">
          <div className="flex items-center gap-space-sm">
            <LogoTienda regla={tienda.regla} subido={urlLogo(tienda)} className="h-20 w-20" />
            <label className={`${botonChico} cursor-pointer ${subirLogo.isPending ? 'opacity-50 pointer-events-none' : ''}`}>
              Cambiar logo
              <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Subir el logo de mi tienda"
                className="sr-only" onChange={(e) => { logo(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <span className="font-body-sm text-body-sm text-outline">PNG, JPG o WebP, hasta 300 KB</span>
          </div>
          <Campo etiqueta="Presentación" ayuda="Qué juegan, cómo es el local, lo que quieras contar. Hasta 1000 letras.">
            <textarea value={datos.presentacion} onChange={cambiar('presentacion')} maxLength={1000} rows={4} className={claseCampo()} />
          </Campo>
        </Seccion>
        <Seccion titulo="Horarios" subtitulo="Tocá los días que juegan y poné desde qué hora">
          <ListaHorarios horarios={datos.horarios} cambiar={(horarios) => setDatos({ ...datos, horarios })} />
        </Seccion>
        <Seccion titulo="Dónde queda">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            <Campo etiqueta="Dirección">
              <input required maxLength={200} value={datos.direccion} onChange={cambiar('direccion')} className={claseCampo()} />
            </Campo>
            <Campo etiqueta="Provincia o país">
              <select value={datos.provincia} onChange={cambiar('provincia')} className={claseCampo()}>
                {(PROVINCIAS.includes(datos.provincia) ? PROVINCIAS : [datos.provincia, ...PROVINCIAS]).map((p) => <option key={p}>{p}</option>)}
              </select>
            </Campo>
            <Campo etiqueta="Ciudad o barrio">
              <input maxLength={80} value={datos.ciudad} onChange={cambiar('ciudad')} className={claseCampo()} />
            </Campo>
          </div>
        </Seccion>
        <Seccion titulo="Contacto (opcional)">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-space-md">
            <Campo etiqueta="Instagram">
              <input value={datos.instagram} onChange={cambiar('instagram')} placeholder="@tutienda" className={claseCampo()} />
            </Campo>
            <Campo etiqueta="WhatsApp" ayuda="Si lo ponés, lo ven todos los jugadores.">
              <input type="tel" value={datos.whatsapp} onChange={cambiar('whatsapp')} className={claseCampo()} />
            </Campo>
            <Campo etiqueta="Página web">
              <input type="url" value={datos.web} onChange={cambiar('web')} placeholder="https://" className={claseCampo()} />
            </Campo>
          </div>
        </Seccion>
        <BotonPrincipal type="submit" ocupado={guardar.isPending} disabled={datos.horarios.length === 0}>
          Guardar cambios
        </BotonPrincipal>
      </form>
      <VistaPrevia tienda={tienda} datos={datos} />
      </div>
    </div>
  )
}

function Seccion({ titulo, subtitulo, children }: { titulo: string; subtitulo?: string; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-space-md">
      <div>
        <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">{titulo}</h2>
        {subtitulo && <p className="font-body-sm text-body-sm text-on-surface-variant">{subtitulo}</p>}
      </div>
      {children}
    </section>
  )
}

/** Cómo va quedando, antes de guardar. */
function VistaPrevia({ tienda, datos: d }: { tienda: TiendaDetalle; datos: DatosPagina }) {
  const titulo = 'font-headline-sm text-headline-sm font-semibold text-on-surface'
  return (
    <aside aria-label="Así la ven los jugadores" className="lg:sticky lg:top-24 flex flex-col gap-3">
      <p className="text-[15px] text-primary-fixed">Así la ven los jugadores</p>
      <div className="flex flex-col gap-6 p-5 md:p-6 border border-outline-variant bg-surface-container-lowest text-[15px] text-on-surface">
        <div className="flex items-center gap-4">
          <LogoTienda regla={tienda.regla} subido={urlLogo(tienda)} className="h-20 w-20" />
          <div className="min-w-0">
            <p className="font-headline-md text-[28px] leading-8 font-semibold">{tienda.nombre}</p>
            <p className="text-on-surface-variant">{[d.direccion, d.ciudad, d.provincia].filter(Boolean).join(', ')}</p>
          </div>
        </div>
        <div>
          <p className={titulo}>Próximos eventos</p>
          <p className="text-on-surface-variant">Tus eventos, tus ligas y los resultados se agregan solos.</p>
        </div>
        {d.horarios.length > 0 && (
          <div>
            <p className={titulo}>Horarios</p>
            {d.horarios.map((h) => (
              <p key={h.dia} className="flex justify-between gap-3 py-2 border-b border-surface-container-highest">
                <strong className="font-semibold">{h.dia}</strong>{h.hasta ? `${h.desde} a ${h.hasta}` : `desde las ${h.desde}`}
              </p>
            ))}
          </div>
        )}
        {d.presentacion && <div><p className={titulo}>La tienda</p><p className="text-on-surface-variant whitespace-pre-line break-words">{d.presentacion}</p></div>}
        {(d.instagram || d.whatsapp || d.web) && (
          <div className="flex flex-wrap gap-2">
            {d.instagram && <span className={CONTACTO}>Instagram</span>}
            {d.whatsapp && <span className={CONTACTO}>WhatsApp</span>}
            {d.web && <span className={CONTACTO}>Página web</span>}
          </div>
        )}
      </div>
    </aside>
  )
}

const CONTACTO = 'inline-flex items-center min-h-10 px-4 bg-surface-container-high font-body-sm text-body-sm font-semibold'

function ListaHorarios({ horarios, cambiar }: { horarios: Horarios; cambiar: (h: Horarios) => void }) {
  const tocar = (dia: string) => cambiar(horarios.some((h) => h.dia === dia)
    ? horarios.filter((h) => h.dia !== dia)
    : DIAS.flatMap((d) => (d === dia ? [{ dia, desde: '19:00', hasta: null }] : horarios.filter((h) => h.dia === d))))
  const editar = (dia: string, campo: 'desde' | 'hasta', valor: string) =>
    cambiar(horarios.map((h) => (h.dia === dia ? { ...h, [campo]: campo === 'hasta' && !valor ? null : valor } : h)))

  return (
    <ul className="flex flex-col divide-y divide-surface-container-highest">
      {DIAS.map((dia) => {
        const h = horarios.find((x) => x.dia === dia)
        return (
          <li key={dia} className="py-space-sm flex flex-wrap items-center gap-space-sm">
            <label className="flex items-center gap-2 w-32 min-h-12 text-[15px] text-on-surface">
              <input type="checkbox" checked={!!h} onChange={() => tocar(dia)} className="accent-primary h-5 w-5" />
              {dia}
            </label>
            {h && (
              <span className="flex items-center gap-2">
                <input type="time" required value={h.desde} onChange={(e) => editar(dia, 'desde', e.target.value)}
                  aria-label={`${dia}: desde`} className={claseCampo('w-32')} />
                <span className="text-outline">a</span>
                <input type="time" value={h.hasta ?? ''} onChange={(e) => editar(dia, 'hasta', e.target.value)}
                  aria-label={`${dia}: hasta (opcional)`} className={claseCampo('w-32')} />
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
