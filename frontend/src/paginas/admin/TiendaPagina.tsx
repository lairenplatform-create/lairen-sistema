// Panel de una tienda → Mi página (B4): lo que ven los jugadores en /tiendas/:id. Solo la edita el dueño.
// Cada día que juega va con su horario; el logo lo sube el dueño acá (o el admin) y fotos del local no hay.

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useGuardarPagina, useMiPagina, useSubirMiLogo } from '../../api/consultas'
import type { DatosPagina, TiendaDetalle } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { DIAS, PROVINCIAS, urlLogo } from '../../ui/tiendas'
import { botonChico, claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, Tarjeta, type Resultado } from './piezas'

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
    <div className="flex flex-col gap-space-lg max-w-4xl">
      <CabeceraAdmin titulo="Mi página"
        descripcion="Lo que ven los jugadores de tu tienda. El logo lo subís acá; tus eventos y ligas se agregan solos." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <form onSubmit={enviar} aria-label="Mi página" className="flex flex-col gap-space-lg">
        <Tarjeta titulo="La tienda" icono="storefront"
          acciones={<Link to={`/tiendas/${tienda.id}`} className="flex items-center gap-1 font-label-sm text-label-sm uppercase tracking-wider text-secondary hover:underline">
            <Icono nombre="visibility" className="text-[16px]" /> Ver mi página</Link>}>
          <div className="flex items-center gap-space-sm">
            <LogoTienda regla={tienda.regla} subido={urlLogo(tienda)} className="h-12 w-12" />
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
        </Tarjeta>
        <Tarjeta titulo="Horarios" icono="schedule" subtitulo="Tocá los días que juegan y poné desde qué hora">
          <ListaHorarios horarios={datos.horarios} cambiar={(horarios) => setDatos({ ...datos, horarios })} />
        </Tarjeta>
        <Tarjeta titulo="Dónde queda" icono="location_on">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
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
        </Tarjeta>
        <Tarjeta titulo="Contacto (opcional)" icono="contact_phone">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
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
        </Tarjeta>
        <BotonPrincipal type="submit" icono="save" ocupado={guardar.isPending} disabled={datos.horarios.length === 0}>
          Guardar cambios
        </BotonPrincipal>
      </form>
    </div>
  )
}

function ListaHorarios({ horarios, cambiar }: { horarios: Horarios; cambiar: (h: Horarios) => void }) {
  const tocar = (dia: string) => cambiar(horarios.some((h) => h.dia === dia)
    ? horarios.filter((h) => h.dia !== dia)
    : DIAS.flatMap((d) => (d === dia ? [{ dia, desde: '19:00', hasta: null }] : horarios.filter((h) => h.dia === d))))
  const editar = (dia: string, campo: 'desde' | 'hasta', valor: string) =>
    cambiar(horarios.map((h) => (h.dia === dia ? { ...h, [campo]: campo === 'hasta' && !valor ? null : valor } : h)))

  return (
    <ul className="flex flex-col divide-y divide-surface-container">
      {DIAS.map((dia) => {
        const h = horarios.find((x) => x.dia === dia)
        return (
          <li key={dia} className="py-space-sm flex flex-wrap items-center gap-space-sm">
            <label className="flex items-center gap-2 w-32 font-body-md text-body-md text-on-surface">
              <input type="checkbox" checked={!!h} onChange={() => tocar(dia)} className="accent-secondary h-4 w-4" />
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
