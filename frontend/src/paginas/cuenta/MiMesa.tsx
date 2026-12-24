// "Mi partida" (/mesa): la mesa del jugador en el evento en curso, con sus rondas, las mesas (o las llaves del top) y
// las posiciones. Vale el primero que carga el resultado: si hay un error, lo corrige el juez.

import { useState, type ReactNode } from 'react'
import { Link, Navigate } from 'react-router'
import { useDejarTorneo, useEventoDeMiMesa, useMiMesa, useMisInscripciones, useMisRondas, useReportar, useTiendasActivas } from '../../api/consultas'
import type { EventoDetalle, JugadorRef, LadoMesa, MiMesa as Mesa } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useReloj } from '../../componentes/evento/reloj'
import { RelojRonda } from '../../componentes/evento/RelojRonda'
import { Rueda } from '../../componentes/evento/Rueda'
import { VistaEvento } from '../../componentes/evento/VistaEvento'
import { INICIO_PANEL } from '../../layout/panel'
import { useTitulo } from '../../layout/useTitulo'
import { cuantasCartas, esDelTop, nombreRonda } from '../../torneo/evento'
import { miTop, nombreLlave, type MiTop, type Paso } from '../../torneo/top'
import { BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { urlLogo } from '../../ui/tiendas'
import { Partida } from './Partida'
import { ErrorFormulario, PantallaCuenta, SinInternet } from './piezas'

const TITULO = 'font-headline-md text-[27px] leading-8 font-semibold text-on-surface'
const TARJETA = 'flex flex-col gap-3.5 px-4 py-4.5 md:p-6 bg-surface-container-low'
const TEXTO = 'text-[15px] leading-[22px] text-on-surface-variant'

export function MiMesa() {
  useTitulo('Mi partida')
  const sesion = useSesion()
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: '/mesa' }} />
  if (sesion.rol !== 'JUGADOR') return <Navigate to={INICIO_PANEL[sesion.rol]} replace />
  return <Contenido />
}

function Contenido() {
  const mesa = useMiMesa()
  if (mesa.isPending) return <PantallaCuenta titulo="Mi partida"><Cargando /></PantallaCuenta>
  if (mesa.isError) {
    return <PantallaCuenta titulo="Mi partida"><MensajeError error={mesa.error} reintentar={() => void mesa.refetch()} /></PantallaCuenta>
  }
  if (!mesa.data) {
    return (
      <PantallaCuenta titulo="Mi partida">
        <p className="font-body-md text-body-md text-on-surface-variant">
          No estás jugando ningún evento ahora. Cuando el juez publique la ronda, tu mesa aparece acá.
        </p>
        <Link to="/cuenta" className="font-body-md text-body-md text-primary underline hover:text-primary-fixed">Volver a mi cuenta</Link>
      </PantallaCuenta>
    )
  }
  return <Tablero key={mesa.data.partidoId} mesa={mesa.data} />
}

function Tablero({ mesa }: { mesa: Mesa }) {
  const evento = useEventoDeMiMesa(mesa)
  const detalle = evento.data
  const tienda = useTiendasActivas().data?.find((t) => t.id === detalle?.evento.tiendaId)
  const [jugando, setJugando] = useState(false)
  if (jugando && mesa.rival && mesa.enJuego) return <Partida mesa={mesa} rival={mesa.rival} volver={() => setJugando(false)} />

  if (evento.isPending) return <PantallaCuenta titulo="Mi partida"><Cargando /></PantallaCuenta>

  const top = detalle ? miTop(detalle, mesa.yo.jugadorId) : null
  const ultima = detalle?.rondas.at(-1)
  const enTop = !!ultima && esDelTop(ultima)
  const ronda = enTop ? nombreLlave(ultima.partidos.length)[0] : nombreRonda(mesa.etiqueta, detalle?.evento.rondasSuizas)
  const partida = (
    <div className="flex flex-col gap-4">
      <SinInternet />
      {mesa.sanciones.length > 0 && (
        <section aria-label="Mis sanciones" className="flex flex-col gap-1 p-4 border border-error-container text-[15px]">
          {mesa.sanciones.map((s) => <p key={s.id}><strong className="text-error">{s.texto}</strong> · {s.motivo}</p>)}
        </section>
      )}
      {top ? <EnElTop mesa={mesa} top={top} rondasSuizas={detalle?.evento.rondasSuizas} abrir={() => setJugando(true)} /> : <MiRonda mesa={mesa} detalle={detalle} ronda={ronda} abrir={() => setJugando(true)} />}
      {detalle && !top && <MiFecha detalle={detalle} yo={mesa.yo.jugadorId} />}
      {top && top.estado !== 'afuera' && <MisRondas titulo="Mi top" bajada={`Entraste ${top.puesto}.º, con ${top.puntos} puntos.`} pasos={top.camino} sinEmpezar={!mesa.reloj} />}
      {!top && <Dejar mesa={mesa} detalle={detalle} />}
    </div>
  )
  return (
    <div className="contenedor pt-4 pb-8 md:py-10 flex flex-col gap-3 md:gap-9">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 md:gap-4.5 min-w-0">
          <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-11 w-11 md:h-16 md:w-16" />
          <div className="min-w-0">
            <h1 className="font-headline-md text-[21px] leading-6 md:text-[38px] md:leading-10 font-semibold text-balance text-on-surface">
              <Link to={`/eventos/${mesa.eventoId}`} className="hover:underline">{detalle?.evento.nombre ?? mesa.tienda}</Link>
            </h1>
            <p className="text-[13px] leading-5 md:text-base text-on-surface-variant">{[mesa.tienda, tienda?.provincia].filter(Boolean).join(', ')}{detalle && `. ${detalle.standing.length} jugadores`}</p>
          </div>
        </div>
        {top?.estado !== 'campeon' && <RelojRonda reloj={mesa.reloj} ronda={ronda} derecha />}
      </header>
      {detalle ? <VistaEvento detalle={detalle} partida={partida} /> : partida}
    </div>
  )
}

function Encabezado({ titulo, detalle }: { titulo: string; detalle: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="font-headline-md text-[26px] md:text-[34px] leading-9 font-semibold text-on-surface">{titulo}</h2>
      <span className="text-right text-[15px] text-on-surface-variant">{detalle}</span>
    </div>
  )
}

const seJuega = (mesa: Mesa) => `se juega ${mesa.paraGanar === 1 ? 'a 1' : 'a 3'}`

/** Mi mesa en las rondas suizas: ver el mazo rival, el contador o cómo salió. */
function MiRonda({ mesa, detalle, ronda, abrir }: { mesa: Mesa; detalle?: EventoDetalle; ronda: string; abrir: () => void }) {
  const viendoMazo = useReloj(mesa.reloj)?.fase === 'mazo'
  const { rival } = mesa
  return (
    <>
      <Encabezado titulo={mesa.mesa ? `Mesa ${mesa.mesa}` : 'Tu ronda'} detalle={`${ronda}, ${seJuega(mesa)}`} />
      {!rival ? <Aviso titulo="Pase gratis">Ganás esta ronda sin jugar. {queSigue(mesa, detalle)}</Aviso>
        : !mesa.enJuego ? <Aviso titulo={comoSalio(mesa)}>Resultado confirmado. {!mesa.drop && queSigue(mesa, detalle)} Si hay un error, avisale al juez.</Aviso>
          : viendoMazo && mesa.listaRival ? (
            <section aria-label="Mazo rival" className={TARJETA}>
              <h2 className={TITULO}>El mazo de {rival.nombre}</h2>
              <p className={TEXTO}>Tenés 5 minutos para verlo y sidear. Cuando termina el tiempo, deja de verse y empieza la partida.</p>
              <span className="font-body-sm text-body-sm font-semibold">{cuantasCartas(mesa.listaRival)}</span>
              <p className="p-4 bg-surface-container-lowest border border-surface-container-highest text-[15px] leading-[26px] whitespace-pre-wrap">{mesa.listaRival}</p>
            </section>
          ) : <Marcador mesa={mesa} rival={rival} abrir={abrir} />}
    </>
  )
}

function Aviso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return <section aria-label="Resultado" className={TARJETA}><h2 className={TITULO}>{titulo}</h2><p className={TEXTO}>{children}</p></section>
}

function comoSalio(mesa: Mesa) {
  const texto = mesa.ganadorId === null ? 'Empataste' : mesa.ganadorId === mesa.yo.jugadorId ? 'Ganaste' : 'Perdiste'
  const [mejor, peor] = [mesa.gamesGanador ?? 0, mesa.gamesPerdedor ?? 0]
  return mesa.paraGanar === 1 ? texto : `${texto} ${texto === 'Perdiste' ? `${peor} a ${mejor}` : `${mejor} a ${peor}`}`
}

/** Lo que viene después de mi ronda: otra, el top o nada. */
function loQueViene(mesa: Mesa, detalle?: EventoDetalle) {
  const suizas = detalle?.evento.rondasSuizas
  if (!suizas || mesa.ronda < suizas) return `la ronda ${mesa.ronda + 1}`
  return detalle.evento.topCut ? 'el top' : null
}
function queSigue(mesa: Mesa, detalle?: EventoDetalle) {
  const viene = loQueViene(mesa, detalle)
  return !viene ? 'Era la última ronda.' : viene === 'el top' ? 'Cuando se publiquen las llaves, ves acá si entraste.' : `Cuando se publique ${viene}, tu mesa aparece acá.`
}

/** La rueda con las vidas y los botones; al cargar el resultado, abajo se elige cómo salió. */
function Marcador({ mesa, rival, abrir }: { mesa: Mesa; rival: LadoMesa; abrir: () => void }) {
  const [cargando, setCargando] = useState(false)
  return (
    <>
      <div className="flex flex-col bg-gradient-to-b from-[#241c0d] to-surface-container-low">
        <Rueda yo={mesa.yo.vidas} rival={rival.vidas} className="mx-3 mt-3 md:mx-10 md:mt-5">
          <div className="h-full flex items-center justify-center gap-[12%]">
            <Numero lado={rival} /><Numero lado={mesa.yo} mio />
          </div>
        </Rueda>
        <div className="flex flex-col gap-2 p-4 md:p-6">
          <button type="button" onClick={abrir} className={`${BOTON_PRINCIPAL} shadow-brasa`}>Entrar a la partida</button>
          {!cargando && <button type="button" onClick={() => setCargando(true)} className={BOTON_SECUNDARIO}>Cargar resultado</button>}
        </div>
      </div>
      {cargando && <ComoSalio mesa={mesa} cancelar={() => setCargando(false)} />}
    </>
  )
}

function Numero({ lado, mio = false }: { lado: LadoMesa; mio?: boolean }) {
  return (
    <span className="w-[24%] text-center">
      <span className="block truncate font-body-sm text-body-sm md:text-base font-semibold">{mio ? 'Vos' : lado.nombre}</span>
      <span className={`block font-headline-lg text-[44px] md:text-[64px] leading-[0.95] font-semibold lining-nums ${mio ? 'text-primary' : 'text-[#eadfca]'}`}>{lado.vidas}</span>
    </span>
  )
}

const RESULTADOS: Record<string, [mios: number, rival: number][]> = {
  '1': [[1, 0], [0, 0], [0, 1]],
  '2': [[2, 0], [2, 1], [1, 1], [1, 2], [0, 2]],
}

function ComoSalio({ mesa, cancelar }: { mesa: Mesa; cancelar: () => void }) {
  const reportar = useReportar()
  const opciones = RESULTADOS[mesa.paraGanar].filter(([m, r]) => m !== r || !mesa.corte)
  const texto = ([m, r]: [number, number]) =>
    `${m > r ? 'Gané' : m < r ? 'Perdí' : 'Empate'}${mesa.paraGanar === 1 ? '' : ` ${m} a ${r}`}`
  return (
    <section aria-label="Cargar resultado" className={TARJETA}>
      <div className="flex items-center justify-between gap-3">
        <h2 className={TITULO}>¿Cómo salió?</h2>
        <button type="button" onClick={cancelar} className="min-h-12 px-1 font-body-sm text-body-sm text-primary underline">Cancelar</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button key={texto(o)} type="button" disabled={reportar.isPending} onClick={() => reportar.mutate({ mios: o[0], rival: o[1] })}
            className="flex-[1_1_90px] min-h-13 px-2 bg-surface-container-high hover:bg-surface-container-highest text-[15px] font-semibold text-on-surface whitespace-nowrap disabled:opacity-60">{texto(o)}</button>
        ))}
      </div>
      {mesa.corte && <p className={TEXTO}>Si empatan, avisale al juez: la partida vuelve a empezar de cero.</p>}
      <ErrorFormulario error={reportar.error} />
    </section>
  )
}

/** Mis rondas de este evento, con lo que pasó en cada una. */
function MiFecha({ detalle: { evento, rondas, standing }, yo }: { detalle: EventoDetalle; yo: number }) {
  const mazo = useMisInscripciones().data?.find((m) => m.evento.id === evento.id)?.deckList
  const puesto = standing.find((f) => f.jugador.id === yo)?.posicion
  const pasadas = useMisRondas(evento.id, yo, rondas.length).data
  const pasos = rondas.flatMap((r): PasoRonda[] => {
    const p = (r.partidos.length ? r : pasadas?.find((x) => x.ronda === r.ronda))?.partidos.find((x) => x.jugadorA.id === yo || x.jugadorB?.id === yo)
    if (!p) return []
    const estado = p.resultado === 'EN_JUEGO' ? 'juega' : p.ganadorId === yo ? 'gano' : p.ganadorId === null ? 'empato' : 'perdio'
    return [{ ronda: nombreRonda(r.etiqueta), rival: p.jugadorA.id === yo ? p.jugadorB : p.jugadorA, estado }]
  })
  for (let n = rondas.length + 1; n <= (evento.rondasSuizas ?? 0); n++) pasos.push({ ronda: `Ronda ${n}`, rival: null, estado: 'falta' })
  if (!pasos.length) return null
  return <MisRondas titulo="Mi fecha" bajada={`${puesto ? `Vas ${puesto}.º de ${standing.length}.` : ''}${mazo ? ' Mazo enviado.' : ''}`} pasos={pasos} />
}

type PasoRonda = Omit<Paso, 'estado'> & { estado: Paso['estado'] | 'empato' }

function MisRondas({ titulo, bajada, pasos, sinEmpezar = false }: { titulo: string; bajada: string; pasos: PasoRonda[]; sinEmpezar?: boolean }) {
  const ESTADO = { gano: ['Ganaste', 'text-primary font-bold'], perdio: ['Perdiste', 'text-error'], empato: ['Empataste', 'text-on-surface-variant'], juega: [sinEmpezar ? 'Por empezar' : 'En juego', 'text-on-surface'], falta: ['', ''] }
  return (
    <section aria-label={titulo} className="pt-2">
      <h2 className="font-headline-sm text-[22px] leading-7 font-semibold text-on-surface">{titulo}</h2>
      <p className="pb-2.5 font-body-sm text-body-sm text-on-surface-variant">{bajada}</p>
      <ul>
        {pasos.map(({ ronda, rival, estado }) => (
          <li key={ronda} className="grid grid-cols-[78px_1fr_auto] items-center gap-2 min-h-11.5 border-t border-surface-container-highest text-[15px]">
            <span className={`text-[13px] ${estado === 'juega' ? 'text-on-surface' : 'text-outline'}`}>{ronda}</span>
            <Rival rival={rival} estado={estado} />
            <span className={`flex items-center gap-1.5 font-semibold ${ESTADO[estado][1]}`}>{estado === 'gano' && <Icono nombre="crown" relleno className="text-[18px]" />}{ESTADO[estado][0]}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

function Rival({ rival, estado }: { rival: JugadorRef | null; estado: PasoRonda['estado'] }) {
  if (!rival) return <span className="text-on-surface">{estado === 'falta' ? 'A definir' : 'Pase gratis'}</span>
  return (
    <span className="min-w-0 flex items-center gap-1.5">
      {estado === 'perdio' && <Icono nombre="crown" relleno className="text-[18px] text-primary" />}
      <Link to={`/jugadores/${rival.id}`} className={`truncate hover:underline ${estado === 'perdio' ? 'font-bold text-primary' : estado === 'gano' ? 'text-on-surface-variant line-through decoration-error' : 'text-on-surface'}`}>{rival.nombre}</Link>
    </span>
  )
}

const DORADA = 'flex flex-col gap-3 px-4 py-5 md:p-6 bg-gradient-to-br from-secondary-container to-surface-container-low to-70%'

/** Mi lugar en el top: entré, juego, pasé, perdí, gané o quedé afuera. */
function EnElTop({ mesa, top, rondasSuizas, abrir }: { mesa: Mesa; top: MiTop; rondasSuizas?: number | null; abrir: () => void }) {
  const titulo = 'font-headline-md text-[27px] leading-8 font-semibold text-primary'
  const premio = (p?: string) => p && <p className="text-[15px] leading-[22px] font-semibold">Tu premio: {p}.</p>
  const empiezaDespues = !mesa.reloj && mesa.enJuego
  switch (top.estado) {
    case 'afuera': {
      const { ultimo, puntos, puesto, cantidad } = top
      return (
        <Aviso titulo={`No entraste al top ${cantidad}`}>
          Terminaste {puesto}.º, con {puntos} puntos. {ultimo && (ultimo.puntos === puntos
            ? `${ultimo.jugador.nombre} tenía los mismos, pero jugó contra rivales más fuertes.` : `El último que entró tenía ${ultimo.puntos}.`)}
        </Aviso>
      )
    }
    case 'campeon':
      return (
        <section role="status" className={`${DORADA} items-center text-center`}>
          <Icono nombre="crown" relleno className="text-[52px] text-primary" />
          <h2 className={titulo}>¡Ganaste!</h2>
          {premio(top.premio)}
        </section>
      )
    case 'perdi':
      return (
        <section role="status" className={TARJETA}>
          <h2 className={TITULO}>{mesa.drop ? 'Dejaste el torneo' : top.termine ? `Terminaste ${top.termine}.º` : `Quedaste entre los ${top.partidas * 2} mejores`}</h2>
          <p className={TEXTO}>
            {top.rival?.nombre} {top.partidas === 1 ? 'ganó el torneo.' : `pasó a ${nombreLlave(top.partidas / 2)[2]}.`}
            {!top.termine && ` Tu puesto sale cuando termine ${top.partidas === 2 ? 'la otra partida' : 'la ronda'}.`}
          </p>
          {premio(top.premio)}
        </section>
      )
    case 'pase':
      return <Pasaste partidas={top.partidas} rival={top.rival} esperando={top.esperando && [top.esperando.jugadorA, top.esperando.jugadorB]} />
    case 'juega':
      if (!mesa.rival) return <Aviso titulo="Pase gratis">Pasás a la ronda siguiente sin jugar.</Aviso>
      if (empiezaDespues && !top.primera) return <Pasaste partidas={top.partidas} rival={top.rival} esperando={null} />
      if (empiezaDespues) {
        return (
          <section role="status" className={DORADA}>
            <h2 className={titulo}>Entraste al top {top.cantidad}</h2>
            <p className={TEXTO}>Terminaste {top.puesto}.º las {rondasSuizas} rondas. En {nombreLlave(top.partidas)[2]} jugás contra {top.rival?.nombre}, que entró en el puesto {top.lugarRival}. El que pierde queda afuera.</p>
            <p className="text-[15px] leading-[22px] font-semibold">Cuando la tienda arranque la ronda, jugás. No hay tiempo: se juega hasta que uno gane.</p>
          </section>
        )
      }
      return <><Encabezado titulo={nombreLlave(top.partidas)[1]} detalle={seJuega(mesa).replace('se', 'Se')} /><Marcador mesa={mesa} rival={mesa.rival} abrir={abrir} /></>
  }
}

function Pasaste({ partidas, rival, esperando }: { partidas: number; rival: JugadorRef | null; esperando: (JugadorRef | null)[] | null }) {
  return (
    <section role="status" className={DORADA}>
      <h2 className="font-headline-md text-[27px] leading-8 font-semibold text-primary">Pasaste a {nombreLlave(partidas)[2]}</h2>
      <p className={TEXTO}>
        {rival ? `Jugás contra ${rival.nombre}. Cuando la tienda arranque la ronda, tu partida aparece acá.`
          : esperando ? `Esperás al que gane entre ${esperando.map((j) => j?.nombre).join(' y ')}.` : 'Cuando la tienda arranque la ronda, tu partida aparece acá.'}
      </p>
    </section>
  )
}

function Dejar({ mesa, detalle }: { mesa: Mesa; detalle?: EventoDetalle }) {
  const dejar = useDejarTorneo()
  const [seguro, setSeguro] = useState(false)
  const viene = loQueViene(mesa, detalle)
  if (mesa.drop) {
    return (
      <p role="status" className="px-4 py-3.5 border border-[#a12a2a] text-[15px] leading-[22px] text-error">
        Dejaste el torneo. {mesa.enJuego ? 'Terminá esta partida y ya no te emparejan.' : viene && viene !== 'el top' ? `No te emparejan en ${viene}.` : ''}
      </p>
    )
  }
  if (!mesa.puedeDrop || !viene) return null
  if (!seguro) return <button type="button" onClick={() => setSeguro(true)} className={`${BOTON_PELIGRO} w-full`}>Dejar el torneo</button>
  return (
    <div role="alertdialog" aria-label="Dejar el torneo" className="flex flex-col gap-3.5 p-4 border border-[#a12a2a]">
      <p className="text-[15px] leading-[22px] text-on-surface">
        <strong className="font-semibold">¿Dejás el torneo?</strong> {mesa.enJuego ? 'Terminás esta partida y no jugás' : 'No jugás'} {viene}, pero seguís en las posiciones con lo que hiciste.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={dejar.isPending} onClick={() => dejar.mutate()} className={`${BOTON_PRINCIPAL} flex-[1_1_120px] !bg-[#a12a2a] !text-white`}>Sí, dejarlo</button>
        <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} flex-[1_1_150px]`}>Seguir jugando</button>
      </div>
      <ErrorFormulario error={dejar.error} />
    </div>
  )
}
