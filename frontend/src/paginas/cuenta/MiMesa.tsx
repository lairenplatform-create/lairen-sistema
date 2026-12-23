// "Mi partida" (/mesa): la mesa del jugador en el evento en curso, con sus rondas, las mesas y las posiciones. En
// "Entrar a la partida" los dos jugadores mueven el mismo contador de vidas desde sus celulares (se sincroniza cada 3
// segundos); cuando alguien llega a 0, el game es para el rival y las vidas vuelven a 20. Con los games que ganan el
// match (1 a 1, 2 al mejor de 3) aparece "Reportar resultado" ya cargado; también se puede cargar a mano. Vale el
// primero que reporta: si hay un error, lo corrige el juez. Con el resultado, el jugador puede dejar el torneo.

import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { useDejarTorneo, useEvento, useGames, useMiMesa, useReportar, useTiendasActivas, useTurno, useVidas } from '../../api/consultas'
import type { EventoDetalle, LadoMesa, MiMesa as Mesa } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useReloj } from '../../componentes/evento/reloj'
import { RelojRonda } from '../../componentes/evento/RelojRonda'
import { Rueda } from '../../componentes/evento/Rueda'
import { VerLista } from '../../componentes/evento/VerLista'
import { VistaEvento } from '../../componentes/evento/VistaEvento'
import { INICIO_PANEL } from '../../layout/panel'
import { useTitulo } from '../../layout/useTitulo'
import { esDelTop, nombreRonda } from '../../torneo/evento'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, CLASE_VOLVER } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { urlLogo } from '../../ui/tiendas'
import { Confirmar } from '../admin/piezas'
import { AvisoOk, BotonCuenta, ErrorFormulario, PantallaCuenta } from './piezas'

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
  const detalle = useEvento(mesa.eventoId, { enVivo: true }).data
  const tienda = useTiendasActivas().data?.find((t) => t.id === detalle?.evento.tiendaId)
  const [pantalla, setPantalla] = useState<'panel' | 'partida' | 'reportar'>('panel')
  const { rival } = mesa
  const top = esDelTop(mesa)
  const terminado = rival !== null && (mesa.yo.games === mesa.paraGanar || rival.games === mesa.paraGanar)

  if (pantalla === 'partida' && rival && mesa.enJuego) {
    return <Partida mesa={mesa} rival={rival} terminado={terminado} volver={() => setPantalla('panel')} reportar={() => setPantalla('reportar')} />
  }
  return (
    <div className="contenedor pt-5 pb-8 md:py-space-xl flex flex-col gap-space-xl">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-12 w-12 md:h-16 md:w-16" />
          <div className="min-w-0">
            <h1 className="font-headline-md text-[26px] leading-8 md:text-[36px] md:leading-10 font-semibold text-balance text-on-surface">
              <Link to={`/eventos/${mesa.eventoId}`} className="hover:underline">{detalle?.evento.nombre ?? mesa.tienda}</Link>
            </h1>
            <p className="text-on-surface-variant">{[mesa.tienda, tienda?.provincia].filter(Boolean).join(', ')}{detalle && `. ${detalle.standing.length} jugadores`}</p>
          </div>
        </div>
        <RelojRonda reloj={mesa.reloj} derecha />
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_minmax(0,560px)] items-start gap-12">
        <div className="min-w-0 flex flex-col gap-space-lg">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-headline-md text-[32px] leading-9 font-semibold text-on-surface">
              {top ? nombreRonda(mesa.etiqueta) : mesa.mesa ? `Mesa ${mesa.mesa}` : 'Tu ronda'}
            </h2>
            <span className="text-right text-on-surface-variant">
              {[top ? mesa.mesa && `Mesa ${mesa.mesa}` : nombreRonda(mesa.etiqueta), mesa.paraGanar === 1 ? 'se juega a 1' : 'al mejor de 3'].filter(Boolean).join(', ')}
            </span>
          </div>
          {mesa.sanciones.length > 0 && (
            <section aria-label="Mis sanciones" className="flex flex-col gap-1 p-4 border border-error-container text-[15px]">
              {mesa.sanciones.map((s) => <p key={s.id}><strong className="text-error">{s.texto}</strong> · {s.motivo}</p>)}
            </section>
          )}
          {!rival ? <AvisoOk>Esta ronda tenés bye: la ganás {mesa.paraGanar}-0. Esperá la ronda que sigue.</AvisoOk>
            : !mesa.enJuego ? <Resultado mesa={mesa} rival={rival} />
              : (
                <div className="flex flex-col bg-gradient-to-b from-[#241c0d] to-surface-container-low">
                  <Rueda yo={mesa.yo.vidas} rival={rival.vidas} className="mx-3 mt-3 md:mx-6 md:mt-6">
                    <div className="h-full flex items-center justify-center gap-[12%]">
                      <Numero lado={rival} /><Numero lado={mesa.yo} mio />
                    </div>
                  </Rueda>
                  <div className="flex flex-col gap-2 p-4 md:p-6">
                    <button type="button" onClick={() => setPantalla('partida')} className={`${terminado ? BOTON_SECUNDARIO : BOTON_PRINCIPAL} shadow-brasa`}>Entrar a la partida</button>
                    {pantalla !== 'reportar' && (
                      <button type="button" onClick={() => setPantalla('reportar')} className={terminado ? BOTON_PRINCIPAL : BOTON_SECUNDARIO}>
                        {terminado ? 'Reportar resultado' : 'Cargar resultado'}
                      </button>
                    )}
                  </div>
                </div>
              )}
          {rival && mesa.enJuego && pantalla === 'reportar' && <Reportar mesa={mesa} rival={rival} cerrar={() => setPantalla('panel')} />}
          {rival && mesa.listaRival && <VerLista titulo={`Lista de ${rival.nombre}`} lista={mesa.listaRival} />}
          {detalle && <MiFecha detalle={detalle} yo={mesa.yo.jugadorId} />}
          <Drop mesa={mesa} />
        </div>
        {detalle && <VistaEvento detalle={detalle} angosta />}
      </div>
    </div>
  )
}

function Numero({ lado, mio = false }: { lado: LadoMesa; mio?: boolean }) {
  return (
    <span className="w-[24%] text-center">
      <span className="block truncate font-body-sm text-body-sm md:text-base font-semibold">{mio ? 'Vos' : lado.nombre}</span>
      <span className={`block font-headline-lg text-[44px] md:text-[76px] leading-[0.95] font-semibold lining-nums ${mio ? 'text-primary' : 'text-[#eadfca]'}`}>{lado.vidas}</span>
    </span>
  )
}

/** Mis rondas de este evento, con lo que pasó en cada una. */
function MiFecha({ detalle: { rondas, standing }, yo }: { detalle: EventoDetalle; yo: number }) {
  const puesto = standing.find((f) => f.jugador.id === yo)?.posicion
  const mias = rondas.flatMap((r) => {
    const p = r.partidos.find((x) => x.jugadorA.id === yo || x.jugadorB?.id === yo)
    return p ? [{ r, p, rival: p.jugadorA.id === yo ? p.jugadorB : p.jugadorA }] : []
  })
  if (!mias.length) return null
  return (
    <section aria-label="Mi fecha">
      <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">Mi fecha</h2>
      {puesto && <p className="pb-3 text-on-surface-variant">Vas {puesto}.º de {standing.length}.</p>}
      <ul>
        {mias.map(({ r, p, rival }) => {
          const enJuego = p.resultado === 'EN_JUEGO'
          const gane = p.ganadorId === yo
          const [texto, color] = enJuego ? ['En juego', 'text-on-surface'] : gane ? ['Ganaste', 'text-primary'] : p.ganadorId === null ? ['Empataste', 'text-on-surface-variant'] : ['Perdiste', 'text-error']
          return (
            <li key={r.ronda} className="grid grid-cols-[88px_1fr_auto] items-center gap-2 min-h-12 border-t border-surface-container-highest text-[15px]">
              <span className={`font-body-sm text-body-sm ${enJuego ? 'font-semibold text-on-surface' : 'text-outline'}`}>{nombreRonda(r.etiqueta)}</span>
              {rival ? <Link to={`/jugadores/${rival.id}`} className="truncate hover:underline">{rival.nombre}</Link> : <span className="text-outline">Bye</span>}
              <span className={`flex items-center gap-1.5 font-semibold ${color}`}>{gane && <Icono nombre="crown" relleno className="text-[18px]" />}{texto}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** La partida a pantalla completa: la rueda con los botones de vidas, los del rival arriba y los míos abajo. */
function Partida({ mesa, rival, terminado, volver, reportar }: { mesa: Mesa; rival: LadoMesa; terminado: boolean; volver: () => void; reportar: () => void }) {
  const vidas = useVidas()
  const games = useGames()
  const [error, setError] = useState<unknown>(null)
  const reloj = useReloj(mesa.reloj)
  const alTerminar = { onSuccess: () => setError(null), onError: setError }
  const controles = (lado: LadoMesa, mio: boolean) => (
    <Controles lado={lado} mio={mio} paraGanar={mesa.paraGanar} ocupado={vidas.isPending || games.isPending}
      vidas={(cambio) => vidas.mutate({ jugadorId: lado.jugadorId, cambio }, alTerminar)}
      games={(cambio) => games.mutate({ jugadorId: lado.jugadorId, cambio }, alTerminar)} />
  )
  const numero = (lado: LadoMesa, mio: boolean) => (
    <span className={`flex items-center md:flex-1 md:flex-col text-center ${mio ? 'flex-col-reverse' : 'flex-col'}`}>
      <span className={`max-w-32 md:max-w-60 truncate text-base md:text-xl font-semibold ${mio ? 'text-primary-fixed' : 'text-on-surface'}`}>{mio ? 'Vos' : lado.nombre}</span>
      <output aria-label={`Vidas de ${lado.nombre}`} className={`font-headline-lg text-[84px] md:text-[clamp(90px,12vw,160px)] leading-[0.9] font-semibold lining-nums ${mio ? 'text-primary' : 'text-[#eadfca]'}`}>{lado.vidas}</output>
    </span>
  )
  const centro = (
    <div className="h-full flex flex-col md:flex-row items-center justify-between py-[24%] md:py-0 md:px-[18%]">
      {numero(rival, false)}
      <RelojRonda reloj={mesa.reloj} centrado />
      {numero(mesa.yo, true)}
    </div>
  )
  return (
    <section aria-label="La partida" className="fixed inset-0 z-[60] overflow-y-auto pt-safe pb-safe bg-[radial-gradient(80%_60%_at_50%_50%,#2b200d,#0e0e13)]">
      <div className="min-h-full max-w-[1240px] mx-auto px-4 md:px-12 pb-4 flex flex-col gap-3">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center min-h-16">
          <button type="button" autoFocus onClick={volver} className={`${CLASE_VOLVER} !self-center`}><Icono nombre="arrow_back" className="text-[18px]" /> Volver</button>
          <h1 className="font-headline-sm text-2xl font-semibold text-on-surface">{mesa.mesa ? `Mesa ${mesa.mesa}` : nombreRonda(mesa.etiqueta)}</h1>
        </header>
        <ErrorFormulario error={error} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-x-24">
          <div className="order-2 md:order-1 md:col-span-2 justify-self-center w-[min(100%,(100dvh-17rem)*0.7)] md:w-[min(100%,(100dvh-13rem)*2.2)]">
            {/* el óvalo parado va en el celular y el acostado en la compu; los números son los mismos */}
            <div className="relative">
              <Rueda parada yo={mesa.yo.vidas} rival={rival.vidas} className="md:hidden" />
              <Rueda yo={mesa.yo.vidas} rival={rival.vidas} className="hidden md:block" />
              <div className="absolute inset-0">{centro}</div>
            </div>
          </div>
          <div className="order-1 md:order-2">{controles(rival, false)}</div>
          <div className="order-3">{controles(mesa.yo, true)}</div>
        </div>
        {(reloj?.fase === 'adicional' || reloj?.fase === 'cumplido' || mesa.turnoAdicional !== null) && <Turnos turno={mesa.turnoAdicional ?? 0} />}
        {!mesa.rivalConCuenta && <p className="text-center font-body-sm text-body-sm text-on-surface-variant">{rival.nombre} no tiene cuenta: las vidas y el resultado los llevás vos.</p>}
        {terminado && <button type="button" onClick={reportar} className={`${BOTON_PRINCIPAL} w-full md:w-auto md:self-center`}>Reportar resultado</button>}
      </div>
    </section>
  )
}

const BOTON_VIDAS = 'flex-1 min-h-13 border font-title-md text-xl font-semibold text-on-surface datos hover:brightness-125 disabled:opacity-60'

function Controles({ lado, mio, paraGanar, ocupado, vidas, games }: {
  lado: LadoMesa; mio: boolean; paraGanar: number; ocupado: boolean; vidas: (cambio: number) => void; games: (cambio: number) => void
}) {
  const color = mio ? 'bg-dorado-oscuro border-primary/40' : 'bg-surface-container-low border-outline/40'
  return (
    <section aria-label={`Partida de ${lado.nombre}`} className="flex flex-col gap-2">
      <div className="flex gap-1.5">
        {[-5, -1, 1, 5].map((n) => (
          <button key={n} type="button" disabled={ocupado} onClick={() => vidas(n)} className={`${BOTON_VIDAS} ${color}`}
            aria-label={`${n < 0 ? 'Restar' : 'Sumar'} ${Math.abs(n)} ${Math.abs(n) === 1 ? 'vida' : 'vidas'} a ${lado.nombre}`}>{n < 0 ? '−' : '+'}{Math.abs(n)}</button>
        ))}
      </div>
      {(paraGanar > 1 || lado.games > 0) && (
        <span className="flex items-center justify-center gap-1" aria-label={`${lado.games} ${lado.games === 1 ? 'game ganado' : 'games ganados'}`}>
          <button type="button" aria-label={`Restar un game a ${lado.nombre}`} disabled={ocupado || lado.games === 0} onClick={() => games(-1)}
            className="grid place-items-center w-11 h-11 text-on-surface-variant hover:text-on-surface disabled:opacity-30"><Icono nombre="remove" /></button>
          {Array.from({ length: paraGanar }, (_, i) => <span key={i} className={`w-3.5 h-3.5 rounded-full border border-primary ${i < lado.games ? 'bg-primary' : ''}`} />)}
          <button type="button" aria-label={`Sumar un game a ${lado.nombre}`} disabled={ocupado || lado.games === paraGanar} onClick={() => games(1)}
            className="grid place-items-center w-11 h-11 text-on-surface-variant hover:text-on-surface disabled:opacity-30"><Icono nombre="add" /></button>
        </span>
      )}
    </section>
  )
}

function Turnos({ turno }: { turno: number }) {
  const cambiar = useTurno()
  const clase = `${BOTON_VIDAS} flex-none w-14 bg-surface-container-high border-transparent`
  return (
    <div className="self-stretch md:self-center flex items-center justify-between gap-5 pl-4 bg-dorado-oscuro">
      <span className="text-[15px] text-on-surface">Turno adicional <strong>{turno}</strong> de 6</span>
      <span className="flex gap-1">
        <button type="button" className={clase} disabled={cambiar.isPending || turno === 0} onClick={() => cambiar.mutate(-1)} aria-label="Turno anterior">−</button>
        <button type="button" className={clase} disabled={cambiar.isPending || turno === 6} onClick={() => cambiar.mutate(1)} aria-label="Turno siguiente">+</button>
      </span>
    </div>
  )
}

function Reportar({ mesa, rival, cerrar }: { mesa: Mesa; rival: LadoMesa; cerrar: () => void }) {
  const reportar = useReportar()
  const [mios, setMios] = useState(mesa.yo.games)
  const [suyos, setSuyos] = useState(rival.games)
  const empate = mios === suyos
  const problema = empate && mesa.corte ? 'En el top cut no puede haber empate.'
    : empate && mios >= mesa.paraGanar ? (mesa.paraGanar === 1 ? 'A 1, el empate es 0-0.' : 'Un 2-2 no puede ser.') : null
  const opciones = Array.from({ length: mesa.paraGanar + 1 }, (_, n) => n)
  const texto = empate ? `Empate ${mios}-${suyos}` : mios > suyos ? `Gané ${mios}-${suyos}` : `Perdí ${mios}-${suyos}`
  const select = 'h-12 px-3 bg-surface-container-lowest border border-surface-container-highest text-on-surface text-[15px]'
  return (
    <form aria-label="Reportar resultado" className="flex flex-col gap-4 p-5 md:p-6 bg-surface-container-low"
      onSubmit={(e) => { e.preventDefault(); reportar.mutate({ mios, rival: suyos }) }}>
      <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">Reportar resultado</h2>
      <div className="flex flex-wrap items-end gap-space-md">
        <label className="flex flex-col gap-1 font-body-sm text-body-sm text-on-surface-variant">
          Mis games
          <select className={select} value={mios} onChange={(e) => setMios(Number(e.target.value))}>
            {opciones.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-body-sm text-body-sm text-on-surface-variant">
          Games de {rival.nombre}
          <select className={select} value={suyos} onChange={(e) => setSuyos(Number(e.target.value))}>
            {opciones.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
      </div>
      {problema && <p role="alert" className="font-body-sm text-body-sm text-error">{problema}</p>}
      <ErrorFormulario error={reportar.error} />
      <p className="font-body-sm text-body-sm text-outline">Vale el primero que reporta. Si después hay un error, lo corrige el juez.</p>
      <div className="flex flex-wrap items-center gap-space-md">
        <BotonCuenta ocupado={reportar.isPending} disabled={!!problema}>{texto}</BotonCuenta>
        <button type="button" onClick={cerrar} className="font-body-md text-body-md text-on-surface-variant hover:underline">Cancelar</button>
      </div>
    </form>
  )
}

function Resultado({ mesa, rival }: { mesa: Mesa; rival: LadoMesa }) {
  const gane = mesa.ganadorId === mesa.yo.jugadorId
  const marcador = `${mesa.gamesGanador ?? 0}-${mesa.gamesPerdedor ?? 0}`
  const texto = mesa.ganadorId === null ? `Empataste ${marcador} con ${rival.nombre}` : gane ? `Ganaste ${marcador} a ${rival.nombre}` : `Perdiste ${marcador} con ${rival.nombre}`
  return (
    <section aria-label="Resultado" className="flex flex-col gap-1 p-5 md:p-7 bg-gradient-to-br from-dorado-oscuro to-surface-container-low to-70%">
      <p className={`flex items-center gap-2 font-headline-md text-[28px] leading-8 font-semibold ${gane ? 'text-primary' : 'text-on-surface'}`}>{gane && <Icono nombre="crown" relleno />}{texto}</p>
      <p className="text-on-surface-variant">Reportó {mesa.reportadoPor ?? 'el juez'}. Si hay un error, hablá con el juez.</p>
    </section>
  )
}

function Drop({ mesa }: { mesa: Mesa }) {
  const dejar = useDejarTorneo()
  const [confirmando, setConfirmando] = useState(false)
  if (mesa.drop) {
    return <p className="font-body-md text-body-md text-on-surface-variant">Dejaste el torneo. Seguís en el standing con lo que jugaste.</p>
  }
  if (!mesa.puedeDrop) return null
  return (
    <>
      <ErrorFormulario error={dejar.error} />
      <button type="button" onClick={() => setConfirmando(true)}
        className="min-h-12 px-5 border border-error-container text-error hover:bg-error-container/20 font-label-md text-label-md uppercase">
        Dejar el torneo
      </button>
      {confirmando && (
        <Confirmar titulo="¿Dejar el torneo?" textoConfirmar="Dejar el torneo" peligro ocupado={dejar.isPending}
          confirmar={() => dejar.mutate(undefined, { onSettled: () => setConfirmando(false) })}
          cancelar={() => setConfirmando(false)}>
          <p>No te van a emparejar en las rondas que siguen. Seguís en el standing con lo que jugaste.</p>
        </Confirmar>
      )}
    </>
  )
}
