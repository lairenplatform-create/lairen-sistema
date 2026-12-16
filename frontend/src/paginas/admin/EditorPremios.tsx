// Popup para cargar los premios de un evento, uno por puesto y en texto libre (cada tienda da lo suyo:
// crédito, sobres...). Lo usan el admin y cada tienda desde su lista de eventos.

import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { claves, useEvento, useGuardarPremios } from '../../api/consultas'
import { api } from '../../api/endpoints'
import type { Premio } from '../../api/tipos'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { claseCampo } from './estilos'
import type { Resultado } from './piezas'
import { etiqueta } from '../../torneo/evento'

const MAXIMO_PUESTOS = 32
const PUESTOS_POR_DEFECTO = 4

interface EventoConPremios {
  id: number
  tienda: string
  semana: number | null
  nombre: string | null
}

export function EditorPremios({ evento, anteriorId, deTienda, cerrar, avisar }: {
  evento: EventoConPremios
  /** El evento anterior de la misma tienda, para copiar sus premios (null si no hay). */
  anteriorId: number | null
  deTienda: boolean
  cerrar: () => void
  avisar: (r: Resultado) => void
}) {
  const detalle = useEvento(evento.id)
  const boton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    boton.current?.focus()
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar()
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [cerrar])

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 px-margin" onMouseDown={cerrar}>
      <div role="dialog" aria-modal="true" aria-label="Premios del evento" onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[85vh] bg-[#181820] border border-[#3f3f46] shadow-[0_8px_24px_rgba(0,0,0,0.6)] flex flex-col">
        <header className="flex items-center justify-between gap-space-sm p-space-md border-b border-[#3f3f46]">
          <h2 className="flex items-center gap-2 font-headline-sm text-headline-sm text-on-surface">
            <Icono nombre="redeem" className="text-secondary" />
            Premios <span className="text-outline font-body-md text-body-md">{etiqueta(evento)}</span>
          </h2>
          <button ref={boton} type="button" onClick={cerrar} aria-label="Cerrar" className="p-1 text-on-surface-variant hover:text-on-surface">
            <Icono nombre="close" />
          </button>
        </header>
        {detalle.isPending ? (
          <div className="p-space-md"><Cargando /></div>
        ) : detalle.isError || !detalle.data ? (
          <div className="p-space-md"><MensajeError error={detalle.error} reintentar={() => void detalle.refetch()} /></div>
        ) : (
          <Formulario evento={evento} iniciales={detalle.data.premios} anteriorId={anteriorId} deTienda={deTienda}
            cerrar={cerrar} avisar={avisar} />
        )}
      </div>
    </div>
  )
}

type Fila = { posicion: number; descripcion: string }

const vacias = (): Fila[] =>
  Array.from({ length: PUESTOS_POR_DEFECTO }, (_, i) => ({ posicion: i + 1, descripcion: '' }))

function Formulario({ evento, iniciales, anteriorId, deTienda, cerrar, avisar }: {
  evento: EventoConPremios
  iniciales: Premio[]
  anteriorId: number | null
  deTienda: boolean
  cerrar: () => void
  avisar: (r: Resultado) => void
}) {
  const qc = useQueryClient()
  const guardar = useGuardarPremios(deTienda)
  const [filas, setFilas] = useState<Fila[]>(iniciales.length ? iniciales : vacias())
  const [copiando, setCopiando] = useState(false)
  const [aviso, setAviso] = useState<string | null>(null)

  const cambiar = (i: number, descripcion: string) => setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, descripcion } : f)))
  const quitar = (i: number) => setFilas((fs) => fs.filter((_, j) => j !== i))
  const agregar = () => setFilas((fs) => [...fs, { posicion: Math.max(0, ...fs.map((f) => f.posicion)) + 1, descripcion: '' }])

  const copiarAnterior = async () => {
    if (anteriorId === null) return
    setCopiando(true)
    setAviso(null)
    try {
      const anterior = await qc.fetchQuery({ queryKey: claves.evento(anteriorId), queryFn: ({ signal }) => api.evento(anteriorId, { signal }) })
      if (anterior.premios.length) setFilas(anterior.premios.map((p) => ({ ...p })))
      else setAviso('El evento anterior no tenía premios cargados.')
    } catch {
      setAviso('No se pudieron traer los premios del evento anterior.')
    } finally {
      setCopiando(false)
    }
  }

  const enviar = () => {
    const premios = filas.filter((f) => f.descripcion.trim()).map((f) => ({ posicion: f.posicion, descripcion: f.descripcion.trim() }))
    guardar.mutate({ id: evento.id, premios }, {
      onSuccess: (guardados) => {
        cerrar()
        avisar({ tipo: 'ok', texto: guardados.length
          ? <>Premios guardados: <strong>{etiqueta(evento)}</strong> ({guardados.length} puesto{guardados.length === 1 ? '' : 's'}).</>
          : <>Se borraron los premios de <strong>{etiqueta(evento)}</strong>.</> })
      },
      onError: (error) => {
        cerrar()
        avisar({ tipo: 'error', error })
      },
    })
  }

  return (
    <>
      <div className="overflow-y-auto p-space-md flex flex-col gap-space-sm">
        <p className="font-body-sm text-body-sm text-on-surface-variant">
          Escribí lo que gana cada puesto, por ejemplo <em>$20.000 en crédito</em> o <em>3 sobres</em>. Los puestos vacíos no se muestran.
        </p>
        {anteriorId !== null && (
          <button type="button" onClick={() => void copiarAnterior()} disabled={copiando}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm uppercase tracking-wider text-secondary disabled:opacity-50">
            <Icono nombre="content_copy" className="text-[16px]" /> {copiando ? 'Copiando…' : 'Copiar del evento anterior'}
          </button>
        )}
        {aviso && <p role="status" className="font-body-sm text-body-sm text-outline">{aviso}</p>}
        <ol aria-label="Premios por puesto" className="flex flex-col gap-2">
          {filas.map((f, i) => (
            <li key={`${f.posicion}-${i}`} className="flex items-center gap-2">
              <span className="w-10 shrink-0 text-right font-title-md text-title-md text-secondary">{f.posicion}°</span>
              <input value={f.descripcion} onChange={(e) => cambiar(i, e.target.value)} maxLength={120}
                aria-label={`Premio del puesto ${f.posicion}`} placeholder="Sin premio" className={claseCampo()} />
              <button type="button" onClick={() => quitar(i)} aria-label={`Quitar el puesto ${f.posicion}`}
                className="w-9 h-9 shrink-0 flex items-center justify-center bg-surface-container hover:bg-error-container/50 text-error">
                <Icono nombre="close" className="text-[18px]" />
              </button>
            </li>
          ))}
        </ol>
        {filas.length < MAXIMO_PUESTOS && (
          <button type="button" onClick={agregar}
            className="self-start flex items-center gap-1.5 px-3 py-1.5 font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
            <Icono nombre="add" className="text-[16px]" /> Agregar puesto
          </button>
        )}
      </div>
      <footer className="flex justify-end gap-space-sm p-space-md border-t border-[#3f3f46]">
        <button type="button" onClick={cerrar}
          className="px-4 py-2 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
          Cancelar
        </button>
        <button type="button" onClick={enviar} disabled={guardar.isPending}
          className="px-4 py-2 font-label-md text-label-md uppercase tracking-wider bg-primary-container text-on-primary hover:bg-inverse-primary disabled:opacity-50">
          {guardar.isPending ? 'Guardando…' : 'Guardar premios'}
        </button>
      </footer>
    </>
  )
}
