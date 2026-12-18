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
import { EstadoEvento } from '../../ui/EstadoEvento'
import { entradaArgentina, momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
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
  const empezar = useEmpezarEvento(id)
  const { evento, abierta } = datos
  const momento = evento.inicio ? momentoArgentina(evento.inicio) : null
  const avisarError = (error: unknown) => setResultado({ tipo: 'error', error })
  const manejaEventos = usePuede('EVENTOS')

  return (
    <div className="flex flex-col gap-space-lg max-w-4xl">
      <Link to=".." relative="path" className="self-start flex items-center gap-1 font-label-md text-label-md uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
        <Icono nombre="arrow_back" className="text-[18px]" /> Eventos
      </Link>
      <CabeceraAdmin titulo={evento.nombre}
        descripcion={`${momento ? `${momento.dia} ${momento.evento} · ${momento.hora} hs. ` : ''}${datos.anotados.length} de ${evento.cupo ?? '—'} lugares · ${datos.espera.length} en espera · ${datos.presentes} presentes.`} />
      <div className="flex flex-wrap items-center gap-space-sm">
        <EstadoEvento estado={evento.estado} />
        <Link to={`/eventos/${id}`} className="font-body-sm text-body-sm text-secondary hover:underline">Ver la página pública</Link>
        {!abierta && (
          <Link to="rondas" className="flex items-center gap-1 font-body-sm text-body-sm text-secondary hover:underline">
            <Icono nombre="swap_horiz" className="text-[18px]" /> Ir a las rondas
          </Link>
        )}
      </div>
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />

      {abierta && <CompartirLink id={id} />}
      {abierta && manejaEventos && <EditarEvento id={id} datos={datos} avisar={setResultado} />}
      {abierta && <AgregarJugador id={id} avisarError={avisarError} />}
      <Anotados id={id} datos={datos} avisarError={avisarError} />
      {datos.espera.length > 0 && <Espera id={id} datos={datos} avisarError={avisarError} />}

      {abierta && (
        <Tarjeta titulo="Empezar el evento" icono="play_arrow" subtitulo="Cuando estén todos">
          <p className="font-body-md text-body-md text-on-surface-variant">
            Al empezar se cierra la inscripción: nadie más se puede anotar ni bajar, y juegan solo los
            <strong className="text-on-surface"> {datos.presentes} presentes</strong>.
          </p>
          <BotonPrincipal type="button" icono="play_arrow" disabled={datos.presentes < 2} onClick={() => setEmpezando(true)}>
            Empezar evento
          </BotonPrincipal>
          {datos.presentes < 2 && <span className="font-body-sm text-body-sm text-outline">Marcá al menos 2 presentes.</span>}
        </Tarjeta>
      )}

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
    <Tarjeta titulo="Link para anotarse" icono="link" subtitulo="Pasalo por WhatsApp o por el grupo">
      <div className="flex flex-col sm:flex-row gap-space-sm">
        <input readOnly value={link} aria-label="Link para anotarse" onFocus={(e) => e.target.select()} className={claseCampo('flex-1')} />
        <BotonPrincipal type="button" icono={copiado ? 'check' : 'content_copy'} onClick={copiar}>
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
    <Tarjeta titulo="Día, hora, cupo y cómo se juega" icono="edit_calendar">
      <form onSubmit={enviar} className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-space-md">
        <Campo etiqueta="Día y hora" ayuda="Hora de Argentina">
          <input type="datetime-local" required value={inicio} onChange={(e) => setInicio(e.target.value)} className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Cupo">
          <input type="number" required min={2} max={512} value={cupo} onChange={(e) => setCupo(e.target.value)} className={claseCampo()} />
        </Campo>
        <CampoTopCut valor={topCut} cambiar={setTopCut} />
        <CamposDelJuego valor={juego} cambiar={setJuego} conTop={topCut !== null} />
        <BotonPrincipal type="submit" icono="save" ocupado={editar.isPending}>Guardar</BotonPrincipal>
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
    <Tarjeta titulo="Anotar a alguien" icono="person_add" subtitulo="Para los que no tienen cuenta o llegan sin anotarse">
      <Campo etiqueta="Nombre" ayuda="Si ya jugó, elegilo de la lista así suma en el mismo jugador.">
        <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre"
          className={claseCampo()} />
      </Campo>
      {buscando && (
        <ul aria-label="Jugadores encontrados" className="flex flex-col divide-y divide-surface-container">
          {(resultados.data ?? []).slice(0, 8).map((j) => (
            <li key={j.id} className="flex items-center justify-between gap-space-sm py-2">
              <span className="font-body-md text-body-md text-on-surface">{j.nombre}</span>
              <button type="button" disabled={agregar.isPending} onClick={() => anotar({ jugadorId: j.id })}
                className={`${botonChico} text-secondary`}>
                Anotar
              </button>
            </li>
          ))}
          <li className="flex items-center justify-between gap-space-sm py-2">
            <span className="font-body-md text-body-md text-on-surface-variant">Es la primera vez que juega</span>
            <button type="button" disabled={agregar.isPending} onClick={() => anotar({ nombre: texto })}
              className={`${botonChico} text-secondary`}>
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
      className={`${botonChico} text-secondary`}>
      Todos presentes
    </button>
  ) : undefined

  return (
    <Tarjeta titulo={`Anotados (${datos.anotados.length}/${datos.evento.cupo ?? '—'})`} icono="groups" acciones={acciones}
      subtitulo={datos.abierta ? 'Tildá a los que llegaron' : 'La inscripción está cerrada'}>
      {datos.anotados.length === 0 ? (
        <Vacio titulo="Todavía no se anotó nadie">Pasá el link o anotalos desde acá.</Vacio>
      ) : (
        <ul aria-label="Anotados" className="flex flex-col divide-y divide-surface-container">
          {datos.anotados.map((i) => (
            <Fila key={i.id} id={id} inscripcion={i} abierta={datos.abierta} pideLista={datos.evento.pideLista} avisarError={avisarError}>
              <label className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface-variant">
                <input type="checkbox" checked={i.presente} disabled={!datos.abierta || presente.isPending}
                  aria-label={`${i.nombre} presente`}
                  onChange={(e) => presente.mutate({ inscripcionId: i.id, presente: e.target.checked }, { onError: avisarError })} />
                Presente
              </label>
            </Fila>
          ))}
        </ul>
      )}
    </Tarjeta>
  )
}

function Espera({ id, datos, avisarError }: { id: number; datos: InscripcionesTienda; avisarError: (e: unknown) => void }) {
  return (
    <Tarjeta titulo={`Lista de espera (${datos.espera.length})`} icono="hourglass_top"
      subtitulo="Si se libera un lugar, sube el primero y le llega un mail">
      <ol aria-label="Lista de espera" className="flex flex-col divide-y divide-surface-container">
        {datos.espera.map((i) => (
          <Fila key={i.id} id={id} inscripcion={i} abierta={datos.abierta} avisarError={avisarError}>
            <span className="font-label-sm text-label-sm text-outline">#{i.lugarEspera}</span>
          </Fila>
        ))}
      </ol>
    </Tarjeta>
  )
}

function Fila({ id, inscripcion, abierta, pideLista = false, avisarError, children }: {
  id: number; inscripcion: InscripcionTienda; abierta: boolean; pideLista?: boolean; avisarError: (e: unknown) => void; children: ReactNode
}) {
  const sacar = useSacarDeLista(id)
  return (
    <li className="flex flex-wrap items-center justify-between gap-space-sm py-2">
      <span className="flex items-center gap-space-sm min-w-0">
        <Link to={`/jugadores/${inscripcion.jugadorId}`} className="font-body-md text-body-md text-on-surface hover:underline truncate">
          {inscripcion.nombre}
        </Link>
        <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">
          {inscripcion.conCuenta ? 'Se anotó' : 'Lo anotó la tienda'}
        </span>
        {inscripcion.regionalGratis && (
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-secondary" title="Campeón o subcampeón del último Nacional">
            Inscripción gratis
          </span>
        )}
        {pideLista && !inscripcion.deckList && (
          <span className="font-label-sm text-label-sm uppercase tracking-widest text-error">Sin lista</span>
        )}
      </span>
      <span className="flex items-center gap-space-sm">
        {children}
        {abierta && (
          <button type="button" disabled={sacar.isPending} aria-label={`Sacar a ${inscripcion.nombre}`} title="Sacar"
            onClick={() => sacar.mutate(inscripcion.id, { onError: avisarError })}
            className="w-8 h-8 flex items-center justify-center bg-surface-container hover:bg-error-container/50 text-error">
            <Icono nombre="person_remove" className="text-[18px]" />
          </button>
        )}
      </span>
      {pideLista && inscripcion.deckList && <VerLista titulo={`Lista de ${inscripcion.nombre}`} lista={inscripcion.deckList} />}
    </li>
  )
}
