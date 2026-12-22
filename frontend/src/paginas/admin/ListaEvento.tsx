// Panel de la tienda → un evento (/admin/tienda/eventos/:eventoId): el link para anotarse, día, hora y
// cupo, agregar jugadores sin cuenta, marcar presentes y empezar. Al empezar se cierra la inscripción
// y juegan solo los presentes.

import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { VerLista } from '../../componentes/evento/VerLista'

import {
  useAgregarALista, useBuscarJugadores, useEditarEventoMiTienda, useEmpezarEvento, useListaEvento, useMarcarPresente,
  useSacarDeLista, useTodosPresentes,
} from '../../api/consultas'
import type { InscripcionTienda, InscripcionesTienda } from '../../api/tipos'
import { usePuede } from '../../api/useSesion'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { ArcosCupo } from '../../ui/Arcos'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Volver } from '../../ui/Volver'
import { entradaArgentina, momentoArgentina } from '../../ui/formato'
import { CampoTopCut } from './CampoTopCut'
import { CamposDelJuego } from './CamposDelJuego'
import { botonChico, claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta, type Resultado } from './piezas'

export function ListaEvento() {
  const id = useIdParam('eventoId')
  const lista = useListaEvento(id)
  const f = lista.data?.evento
  useTitulo(f ? `${f.nombre} · Lista` : 'Lista del evento')

  if (id === undefined) return <Vacio titulo="No existe ese evento" />
  if (lista.isPending) return <Cargando texto="Cargando la lista…" />
  if (lista.isError) return <MensajeError error={lista.error} reintentar={() => void lista.refetch()} />
  return <Contenido id={id} datos={lista.data} />
}

function Contenido({ id, datos }: { id: number; datos: InscripcionesTienda }) {
  const [resultado, setResultado] = useState<Resultado>(null)
  const [empezando, setEmpezando] = useState(false)
  const [editando, setEditando] = useState(false)
  const empezar = useEmpezarEvento(id)
  const { evento, abierta } = datos
  const momento = evento.inicio ? momentoArgentina(evento.inicio) : null
  const avisarError = (error: unknown) => setResultado({ tipo: 'error', error })
  const manejaEventos = usePuede('EVENTOS')

  return (
    <div className="flex flex-col gap-space-lg">
      <Volver to=".." />
      <CabeceraAdmin titulo={evento.nombre} antes={momento ? `${momento.largo}, ${momento.hora}` : undefined}
        descripcion={[evento.formato, evento.mejorDeSuizo === 1 ? 'A 1 partida' : 'Al mejor de 3', evento.topCut ? `Top ${evento.topCut}` : 'Sin top',
          evento.pideLista && 'Pide mazo'].filter(Boolean).join(', ')} />
      <div className="flex flex-col gap-2">
        {evento.cupo !== null && <ArcosCupo anotados={datos.anotados.length} cupo={evento.cupo} />}
        <p className="text-[15px] font-semibold text-on-surface">
          {datos.anotados.length} de {evento.cupo ?? '—'} anotados, {datos.presentes} presentes{datos.espera.length > 0 && `, ${datos.espera.length} en espera`}
        </p>
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          {abierta
            ? <BotonPrincipal type="button" disabled={datos.presentes < 2} onClick={() => setEmpezando(true)}>Empezar evento</BotonPrincipal>
            : <Link to="rondas" className={BOTON_PRINCIPAL}>Ir a las rondas</Link>}
          {abierta && manejaEventos && (
            <button type="button" aria-expanded={editando} onClick={() => setEditando(!editando)} className={BOTON_SECUNDARIO}>Editar</button>
          )}
          <Link to={`/eventos/${id}`} className={BOTON_SECUNDARIO}>Página pública</Link>
        </div>
        {abierta && <p className="font-body-sm text-body-sm text-on-surface-variant">
          {datos.presentes < 2 ? 'Para empezar, marcá al menos 2 presentes.' : 'Al empezar se cierra la inscripción y juegan solo los presentes.'}
        </p>}
      </div>
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {abierta && editando && <EditarEvento id={id} datos={datos} avisar={setResultado} />}

      <div className={`grid grid-cols-1 gap-space-lg items-start ${abierta ? 'lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10' : ''}`}>
        {abierta && (
          <div className="flex flex-col gap-space-md lg:order-last">
            <CompartirLink id={id} />
            <AgregarJugador id={id} avisarError={avisarError} />
          </div>
        )}
        <div className="flex flex-col gap-space-lg min-w-0">
          <Anotados id={id} datos={datos} avisarError={avisarError} />
          {datos.espera.length > 0 && <Espera id={id} datos={datos} avisarError={avisarError} />}
        </div>
      </div>

      {empezando && (
        <Confirmar titulo="¿Empezar el evento?" textoConfirmar="Empezar" ocupado={empezar.isPending}
          confirmar={() => empezar.mutate(undefined, {
            onSuccess: () => { setEmpezando(false); setResultado({ tipo: 'ok', texto: <>El evento empezó. Se cerró la inscripción. <Link to="rondas" className="text-secondary hover:underline">Armar la ronda 1</Link></> }) },
            onError: (e) => { setEmpezando(false); avisarError(e) },
          })}
          cancelar={() => setEmpezando(false)}>
          <p>Juegan los <strong className="text-on-surface">{datos.presentes} presentes</strong>.
            {datos.anotados.length - datos.presentes > 0 && <> Los {datos.anotados.length - datos.presentes} anotados que no marcaste como presentes no juegan.</>}</p>
          <p>Después de empezar ya no se puede anotar ni bajar nadie.</p>
        </Confirmar>
      )}
    </div>
  )
}

function CompartirLink({ id }: { id: number }) {
  const link = `${window.location.origin}/eventos/${id}`
  const [copiado, setCopiado] = useState(false)
  const copiar = () => {
    void navigator.clipboard?.writeText(link).then(() => {
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    })
  }
  return (
    <Tarjeta titulo="Link para anotarse" subtitulo="Pasalo por WhatsApp o por el grupo">
      <div className="flex flex-col gap-space-sm">
        <input readOnly value={link} aria-label="Link para anotarse" onFocus={(e) => e.target.select()} className={claseCampo()} />
        <BotonPrincipal type="button" onClick={copiar}>
          {copiado ? 'Copiado' : 'Copiar link'}
        </BotonPrincipal>
      </div>
    </Tarjeta>
  )
}

function EditarEvento({ id, datos, avisar }: { id: number; datos: InscripcionesTienda; avisar: (r: Resultado) => void }) {
  const editar = useEditarEventoMiTienda(id)
  const [inicio, setInicio] = useState(datos.evento.inicio ? entradaArgentina(datos.evento.inicio) : '')
  const [cupo, setCupo] = useState(String(datos.evento.cupo ?? ''))
  const [topCut, setTopCut] = useState<number | null>(datos.evento.topCut)
  const { mejorDeSuizo, mejorDeTop, formato, pideLista, listaHasta, verMazo } = datos.evento
  const [juego, setJuego] = useState({ mejorDeSuizo, mejorDeTop, formato: formato ?? '', pideLista, verMazo,
    listaHasta: listaHasta ? entradaArgentina(listaHasta) : null })
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    editar.mutate({ inicio, cupo: Number(cupo), topCut, ...juego }, {
      onSuccess: () => avisar({ tipo: 'ok', texto: 'Guardado. Si subiste el cupo, subió gente de la lista de espera.' }),
      onError: (error) => avisar({ tipo: 'error', error }),
    })
  }
  return (
    <Tarjeta titulo="Día, hora, cupo y cómo se juega">
      <form onSubmit={enviar} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 items-start gap-x-3 gap-y-5">
        <Campo etiqueta="Día y hora" ayuda="Hora de Argentina">
          <input type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Cupo">
          <input type="number" required min={2} max={512} value={cupo} onChange={(e) => setCupo(e.target.value)} className={claseCampo()} />
        </Campo>
        <CampoTopCut valor={topCut} cambiar={setTopCut} />
        <CamposDelJuego valor={juego} cambiar={setJuego} conTop={topCut !== null} />
        <div className="sm:col-span-2 lg:col-span-4"><BotonPrincipal type="submit" ocupado={editar.isPending}>Guardar</BotonPrincipal></div>
      </form>
    </Tarjeta>
  )
}

function AgregarJugador({ id, avisarError }: { id: number; avisarError: (e: unknown) => void }) {
  const [texto, setTexto] = useState('')
  const buscando = texto.trim().length >= 2
  const resultados = useBuscarJugadores(buscando ? texto : '')
  const agregar = useAgregarALista(id)
  const anotar = (quien: { jugadorId: number } | { nombre: string }) =>
    agregar.mutate(quien, { onSuccess: () => setTexto(''), onError: avisarError })

  return (
    <Tarjeta titulo="Anotar a alguien" subtitulo="Para los que no tienen cuenta o llegan sin anotarse">
      <Campo etiqueta="Nombre" ayuda="Si ya jugó, elegilo de la lista así suma en el mismo jugador.">
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre"
          className={claseCampo()} />
      </Campo>
      {buscando && (
        <ul aria-label="Jugadores encontrados" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest">
          {(resultados.data ?? []).slice(0, 8).map((j) => (
            <li key={j.id} className="flex items-center justify-between gap-space-sm py-2">
              <span className="font-body-md text-body-md text-on-surface">{j.nombre}</span>
              <button type="button" disabled={agregar.isPending} onClick={() => anotar({ jugadorId: j.id })}
                className={botonChico}>
                Anotar
              </button>
            </li>
          ))}
          <li className="flex items-center justify-between gap-space-sm py-2">
            <span className="font-body-md text-body-md text-on-surface-variant">Es la primera vez que juega</span>
            <button type="button" disabled={agregar.isPending} onClick={() => anotar({ nombre: texto })}
              className={botonChico}>
              Anotar a «{texto.trim()}» como nuevo
            </button>
          </li>
        </ul>
      )}
    </Tarjeta>
  )
}

function Anotados({ id, datos, avisarError }: { id: number; datos: InscripcionesTienda; avisarError: (e: unknown) => void }) {
  const presente = useMarcarPresente(id)
  const todos = useTodosPresentes(id)
  const acciones = datos.abierta && datos.anotados.length > 0 ? (
    <button type="button" disabled={todos.isPending} onClick={() => todos.mutate(undefined, { onError: avisarError })}
      className={botonChico}>
      Todos presentes
    </button>
  ) : undefined

  return (
    <Listado titulo={`Anotados (${datos.anotados.length}/${datos.evento.cupo ?? '—'})`} acciones={acciones}
      subtitulo={datos.abierta ? 'Tildá a los que llegaron' : 'La inscripción está cerrada'}>
      {datos.anotados.length === 0 ? (
        <Vacio titulo="Todavía no se anotó nadie">Pasá el link o anotalos desde acá.</Vacio>
      ) : (
        <ul aria-label="Anotados" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest">
          {datos.anotados.map((i) => (
            <Fila key={i.id} id={id} inscripcion={i} abierta={datos.abierta} pideLista={datos.evento.pideLista} avisarError={avisarError}>
              <label className="flex items-center gap-2 min-h-11 font-body-sm text-body-sm text-on-surface-variant">
                <input type="checkbox" className="w-5 h-5 accent-primary" checked={i.presente} disabled={!datos.abierta || presente.isPending}
                  aria-label={`${i.nombre} presente`}
                  onChange={(e) => presente.mutate({ inscripcionId: i.id, presente: e.target.checked }, { onError: avisarError })} />
                Presente
              </label>
            </Fila>
          ))}
        </ul>
      )}
    </Listado>
  )
}

function Espera({ id, datos, avisarError }: { id: number; datos: InscripcionesTienda; avisarError: (e: unknown) => void }) {
  return (
    <Listado titulo={`Lista de espera (${datos.espera.length})`}
      subtitulo="Si se libera un lugar, sube el primero y le llega un mail">
      <ol aria-label="Lista de espera" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest">
        {datos.espera.map((i) => (
          <Fila key={i.id} id={id} inscripcion={i} abierta={datos.abierta} avisarError={avisarError}>
            <span className="font-label-sm text-label-sm text-outline">#{i.lugarEspera}</span>
          </Fila>
        ))}
      </ol>
    </Listado>
  )
}

function Listado({ titulo, subtitulo, acciones, children }: { titulo: string; subtitulo: string; acciones?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={titulo} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">{titulo}</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">{subtitulo}</p>
        </div>
        {acciones}
      </div>
      {children}
    </section>
  )
}

function Fila({ id, inscripcion, abierta, pideLista = false, avisarError, children }: {
  id: number; inscripcion: InscripcionTienda; abierta: boolean; pideLista?: boolean; avisarError: (e: unknown) => void; children: ReactNode
}) {
  const sacar = useSacarDeLista(id)
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-4 min-h-13 py-1">
      <span className="flex-1 min-w-36">
        <Link to={`/jugadores/${inscripcion.jugadorId}`} className="block text-[15px] font-semibold text-on-surface hover:underline">{inscripcion.nombre}</Link>
        <span className="block font-body-sm text-body-sm text-outline">
          {inscripcion.conCuenta ? 'Se anotó' : 'Lo anotó la tienda'}{inscripcion.gratis && <span className="text-primary-fixed"> · Inscripción gratis</span>}
        </span>
      </span>
      {pideLista && !inscripcion.deckList && <span className="font-body-sm text-body-sm font-semibold text-primary-fixed">Sin mazo</span>}
      {children}
      {abierta && (
        <button type="button" disabled={sacar.isPending} aria-label={`Sacar a ${inscripcion.nombre}`}
          onClick={() => sacar.mutate(inscripcion.id, { onError: avisarError })}
          className="min-h-11 font-body-sm text-body-sm font-semibold text-error hover:underline disabled:opacity-50">
          Quitar
        </button>
      )}
      {pideLista && inscripcion.deckList && <VerLista titulo={`Lista de ${inscripcion.nombre}`} lista={inscripcion.deckList} />}
    </li>
  )
}
