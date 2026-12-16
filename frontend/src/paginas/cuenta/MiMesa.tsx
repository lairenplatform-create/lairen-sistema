// "Mi mesa" (/mesa): la mesa del jugador en el evento en curso. Los dos jugadores mueven el mismo
// contador de vidas desde sus celulares (se sincroniza cada 3 segundos); cuando alguien llega a 0, el
// game es para el rival y las vidas vuelven a 20. Con los games que ganan el match (1 a 1, 2 al mejor de 3) aparece "Reportar resultado" ya
// cargado; también se puede reportar a mano. Vale el primero que reporta: si hay un error, lo corrige
// el juez. Con el resultado, el jugador puede dejar el torneo.

import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { VerLista } from '../../componentes/evento/VerLista'
import { useDejarTorneo, useGames, useMiMesa, useReportar, useTurno, useVidas } from '../../api/consultas'
import type { LadoMesa, MiMesa as Mesa } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { RelojRonda } from '../../componentes/evento/RelojRonda'
import { useReloj } from '../../componentes/evento/reloj'
import { INICIO_PANEL } from '../../layout/panel'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { Confirmar } from '../admin/piezas'
import { AvisoOk, BotonCuenta, ErrorFormulario, PantallaCuenta } from './piezas'
import { nombreRonda } from '../../torneo/evento'

export function MiMesa() {
  useTitulo('Mi mesa')
  const sesion = useSesion()
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: '/mesa' }} />
  if (sesion.rol !== 'JUGADOR') return <Navigate to={INICIO_PANEL[sesion.rol]} replace />
  return <Contenido />
}

function Contenido() {
  const mesa = useMiMesa()
  if (mesa.isPending) return <PantallaCuenta titulo="Mi mesa"><Cargando /></PantallaCuenta>
  if (mesa.isError) {
    return <PantallaCuenta titulo="Mi mesa"><MensajeError error={mesa.error} reintentar={() => void mesa.refetch()} /></PantallaCuenta>
  }
  if (!mesa.data) {
    return (
      <PantallaCuenta titulo="Mi mesa">
        <p className="font-body-md text-body-md text-on-surface-variant">
          No estás jugando ningún evento ahora. Cuando el juez publique la ronda, tu mesa aparece acá.
        </p>
        <Link to="/cuenta" className="font-body-md text-body-md text-secondary hover:underline">Volver a mi cuenta</Link>
      </PantallaCuenta>
    )
  }
  return <Tablero mesa={mesa.data} />
}

function Tablero({ mesa }: { mesa: Mesa }) {
  const titulo = `${nombreRonda(mesa.etiqueta)}${mesa.mesa ? ` · Mesa ${mesa.mesa}` : ''}`
  return (
    <PantallaCuenta titulo={titulo} bajada={<Link to={`/eventos/${mesa.eventoId}`} className="text-secondary hover:underline">{mesa.tienda}</Link>}>
      <RelojRonda reloj={mesa.reloj} />
      {mesa.rival && mesa.listaRival && <VerLista titulo={`Lista de ${mesa.rival.nombre}`} lista={mesa.listaRival} />}
      {mesa.sanciones.length > 0 && (
        <section aria-label="Mis sanciones" className="flex flex-col gap-1 p-space-sm border-l-[3px] border-error bg-surface-container-lowest">
          {mesa.sanciones.map((s) => (
            <p key={s.id} className="font-body-md text-body-md text-on-surface"><strong>{s.texto}</strong> · {s.motivo}</p>
          ))}
        </section>
      )}
      {!mesa.rival ? (
        <AvisoOk>Esta ronda tenés bye: la ganás {mesa.paraGanar}-0. Esperá la ronda que sigue.</AvisoOk>
      ) : mesa.enJuego ? (
        <EnJuego mesa={mesa} rival={mesa.rival} />
      ) : (
        <Resultado mesa={mesa} rival={mesa.rival} />
      )}
      {!mesa.rival && <Drop mesa={mesa} />}
    </PantallaCuenta>
  )
}

function EnJuego({ mesa, rival }: { mesa: Mesa; rival: LadoMesa }) {
  const vidas = useVidas()
  const games = useGames()
  const [error, setError] = useState<unknown>(null)
  const [reportando, setReportando] = useState(false)
  const reloj = useReloj(mesa.reloj)
  const terminado = mesa.yo.games === mesa.paraGanar || rival.games === mesa.paraGanar
  const ocupado = vidas.isPending || games.isPending
  const cambiarVidas = (jugadorId: number, cambio: number) =>
    vidas.mutate({ jugadorId, cambio }, { onSuccess: () => setError(null), onError: setError })
  const cambiarGames = (jugadorId: number, cambio: number) =>
    games.mutate({ jugadorId, cambio }, { onSuccess: () => setError(null), onError: setError })

  return (
    <>
      <ErrorFormulario error={error} />
      {!mesa.rivalConCuenta && (
        <p className="font-body-sm text-body-sm text-outline">{rival.nombre} no tiene cuenta: las vidas y el resultado los llevás vos.</p>
      )}
      <div className="flex flex-col gap-space-sm">
        <Contador lado={rival} rival paraGanar={mesa.paraGanar} ocupado={ocupado} vidas={(c) => cambiarVidas(rival.jugadorId, c)} games={(c) => cambiarGames(rival.jugadorId, c)} />
        <Contador lado={mesa.yo} paraGanar={mesa.paraGanar} ocupado={ocupado} vidas={(c) => cambiarVidas(mesa.yo.jugadorId, c)} games={(c) => cambiarGames(mesa.yo.jugadorId, c)} />
      </div>
      {(reloj?.fase === 'adicional' || reloj?.fase === 'cumplido' || mesa.turnoAdicional !== null) && <Turnos turno={mesa.turnoAdicional ?? 0} />}
      {reportando ? (
        <Reportar mesa={mesa} rival={rival} cerrar={() => setReportando(false)} />
      ) : terminado ? (
        <BotonCuenta type="button" icono="flag" onClick={() => setReportando(true)}>Reportar resultado</BotonCuenta>
      ) : (
        <button type="button" onClick={() => setReportando(true)}
          className="self-start font-body-md text-body-md text-secondary hover:underline">
          Reportar el resultado a mano
        </button>
      )}
    </>
  )
}

const botonVidas = 'min-w-12 px-2 py-2 bg-surface-container hover:bg-surface-container-high active:bg-surface-container-highest font-title-md text-title-md text-on-surface disabled:opacity-50'

function Contador({ lado, rival = false, paraGanar, ocupado, vidas, games }: {
  lado: LadoMesa; rival?: boolean; paraGanar: number; ocupado: boolean; vidas: (cambio: number) => void; games: (cambio: number) => void
}) {
  return (
    <section aria-label={`Vidas de ${lado.nombre}`}
      className={`flex flex-col gap-space-xs p-space-md border ${rival ? 'border-surface-container-high bg-surface-container-lowest' : 'border-secondary/40 bg-surface-container-low'}`}>
      <div className="flex items-center justify-between gap-space-sm">
        <span className="font-title-md text-title-md text-on-surface">{lado.nombre}{!rival && <span className="text-outline"> (vos)</span>}</span>
        <span className="flex items-center gap-1" aria-label={`${lado.games} ${lado.games === 1 ? 'game ganado' : 'games ganados'}`}>
          <button type="button" aria-label={`Restar un game a ${lado.nombre}`} disabled={ocupado || lado.games === 0} onClick={() => games(-1)}
            className="px-1 text-outline hover:text-on-surface disabled:opacity-30"><Icono nombre="remove" className="text-[18px]" /></button>
          {Array.from({ length: paraGanar }, (_, i) => (
            <span key={i} className={`w-3 h-3 rounded-full border border-secondary ${i < lado.games ? 'bg-secondary' : ''}`} />
          ))}
          <button type="button" aria-label={`Sumar un game a ${lado.nombre}`} disabled={ocupado || lado.games === paraGanar} onClick={() => games(1)}
            className="px-1 text-outline hover:text-on-surface disabled:opacity-30"><Icono nombre="add" className="text-[18px]" /></button>
        </span>
      </div>
      <div className="flex items-center justify-between gap-space-sm">
        <div className="flex gap-1">
          <button type="button" className={botonVidas} disabled={ocupado} onClick={() => vidas(-5)} aria-label={`Restar 5 vidas a ${lado.nombre}`}>−5</button>
          <button type="button" className={botonVidas} disabled={ocupado} onClick={() => vidas(-1)} aria-label={`Restar 1 vida a ${lado.nombre}`}>−1</button>
        </div>
        <output aria-label={`Vidas de ${lado.nombre}`} className="tabular-nums font-headline-lg text-headline-lg text-on-surface">{lado.vidas}</output>
        <div className="flex gap-1">
          <button type="button" className={botonVidas} disabled={ocupado} onClick={() => vidas(1)} aria-label={`Sumar 1 vida a ${lado.nombre}`}>+1</button>
          <button type="button" className={botonVidas} disabled={ocupado} onClick={() => vidas(5)} aria-label={`Sumar 5 vidas a ${lado.nombre}`}>+5</button>
        </div>
      </div>
    </section>
  )
}

function Turnos({ turno }: { turno: number }) {
  const cambiar = useTurno()
  return (
    <div className="flex items-center justify-between gap-space-sm px-space-md py-space-sm bg-surface-container-lowest border-l-[3px] border-secondary">
      <span className="font-body-md text-body-md text-on-surface">Turno adicional <strong>{turno}</strong> de 6</span>
      <span className="flex gap-1">
        <button type="button" className={botonVidas} disabled={cambiar.isPending || turno === 0} onClick={() => cambiar.mutate(-1)} aria-label="Turno anterior">−</button>
        <button type="button" className={botonVidas} disabled={cambiar.isPending || turno === 6} onClick={() => cambiar.mutate(1)} aria-label="Turno siguiente">+</button>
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
  const select = 'bg-[#0a0a0c] border border-[#27272a] text-on-surface px-3 py-2 font-body-md text-body-md'
  return (
    <form aria-label="Reportar resultado" className="flex flex-col gap-space-sm p-space-md bg-surface-container-low"
      onSubmit={(e) => { e.preventDefault(); reportar.mutate({ mios, rival: suyos }) }}>
      <h2 className="font-title-md text-title-md text-on-surface">Reportar resultado</h2>
      <div className="flex flex-wrap items-end gap-space-md">
        <label className="flex flex-col gap-1 font-label-sm text-label-sm uppercase tracking-widest text-outline">
          Mis games
          <select className={select} value={mios} onChange={(e) => setMios(Number(e.target.value))}>
            {opciones.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-label-sm text-label-sm uppercase tracking-widest text-outline">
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
        <BotonCuenta icono="flag" ocupado={reportar.isPending} disabled={!!problema}>{texto}</BotonCuenta>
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
    <>
      <section aria-label="Resultado" className="flex flex-col gap-1 p-space-md bg-surface-container-low border-l-[3px] border-secondary">
        <p className="font-title-md text-title-md text-on-surface">{texto}</p>
        <p className="font-body-sm text-body-sm text-outline">
          Reportó {mesa.reportadoPor ?? 'el juez'}. Si hay un error, hablá con el juez.
        </p>
      </section>
      <Drop mesa={mesa} />
    </>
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
        className="self-start flex items-center gap-1 font-body-md text-body-md text-on-surface-variant hover:text-error">
        <Icono nombre="logout" className="text-[18px]" /> Dejar el torneo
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
