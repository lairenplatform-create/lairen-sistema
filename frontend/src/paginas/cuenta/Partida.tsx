// La partida a pantalla completa: la rueda con las vidas y los botones, los del rival arriba y los míos abajo. Los dos
// jugadores mueven el mismo contador desde sus celulares (se sincroniza cada 3 segundos). Cuando alguien llega a 0, la
// partida es para el otro; con las que hacen falta para ganar, se carga el resultado.

import { useState } from 'react'
import { useGames, useReportar, useTurno, useVidas } from '../../api/consultas'
import type { LadoMesa, MiMesa } from '../../api/tipos'
import { mmss, useReloj } from '../../componentes/evento/reloj'
import { Rueda } from '../../componentes/evento/Rueda'
import { nombreRonda } from '../../torneo/evento'
import { BOTON_PRINCIPAL, CLASE_VOLVER } from '../../ui/clases'
import { Icono } from '../../ui/Icono'
import { ErrorFormulario, SinInternet } from './piezas'

const VIDAS = 20
interface Toque { jugadorId: number; cambio: number; antes: { yo: LadoMesa; rival: LadoMesa } }

export function Partida({ mesa, rival, volver }: { mesa: MiMesa; rival: LadoMesa; volver: () => void }) {
  const { yo } = mesa
  const vidas = useVidas()
  const games = useGames()
  const reportar = useReportar()
  const [toques, setToques] = useState<Toque[]>([])
  const gane = yo.games === mesa.paraGanar
  const termino = gane || rival.games === mesa.paraGanar

  const tocar = (lado: LadoMesa, cambio: number) => {
    setToques([...toques, { jugadorId: lado.jugadorId, cambio, antes: { yo, rival } }])
    vidas.mutate({ jugadorId: lado.jugadorId, cambio })
  }
  const deshacer = () => {
    const perdedor = gane ? rival : yo
    // sin toques (entró de nuevo a la pantalla): vuelve a la última vida del que perdió
    const u = toques.at(-1) ?? { jugadorId: perdedor.jugadorId, cambio: -1, antes: { yo, rival, [gane ? 'rival' : 'yo']: { ...perdedor, vidas: 1 } } }
    setToques(toques.slice(0, -1))
    const [tocado, otro] = u.jugadorId === yo.jugadorId ? [u.antes.yo, u.antes.rival] : [u.antes.rival, u.antes.yo]
    if (tocado.vidas + u.cambio > 0) return vidas.mutate({ jugadorId: u.jugadorId, cambio: -u.cambio })
    games.mutate({ jugadorId: otro.jugadorId, cambio: -1 })
    for (const l of [tocado, otro]) if (l.vidas !== VIDAS) vidas.mutate({ jugadorId: l.jugadorId, cambio: l.vidas - VIDAS })
  }

  const botones = (lado: LadoMesa, mio: boolean) => (
    <div role="group" aria-label={`Vidas de ${lado.nombre}`} className={`grid grid-cols-2 gap-2 ${termino ? 'invisible' : ''}`}>
      {[-1, 1].map((n) => (
        <button key={n} type="button" onClick={() => tocar(lado, n)} aria-label={`${n < 0 ? 'Restar' : 'Sumar'} 1 vida a ${lado.nombre}`}
          className={`min-h-16 border font-title-md text-2xl font-semibold text-on-surface datos hover:brightness-125 ${mio ? 'bg-dorado-oscuro border-primary/60' : 'bg-surface-container-low border-outline/60'}`}>{n < 0 ? '−1' : '+1'}</button>
      ))}
    </div>
  )
  const numero = (lado: LadoMesa, mio: boolean) => (
    <span className={`flex items-center gap-1 md:w-[36%] md:flex-col text-center ${mio ? 'flex-col-reverse' : 'flex-col'}`}>
      <span className="flex items-center max-w-44 md:max-w-60 text-base md:text-xl font-semibold text-[#eadfca]">
        <span className="truncate">{mio ? 'Vos' : lado.nombre}</span>
        {mesa.paraGanar > 1 && (
          <span role="img" aria-label={`${lado.games} ${lado.games === 1 ? 'partida ganada' : 'partidas ganadas'}`} className="inline-flex gap-1.25 pl-2">
            {[0, 1].map((i) => <span key={i} className={`w-3 h-3 rounded-full border-[1.5px] ${mio ? 'border-primary' : 'border-[#eadfca]'} ${i < lado.games ? mio ? 'bg-primary' : 'bg-[#eadfca]' : ''}`} />)}
          </span>
        )}
      </span>
      <output aria-label={`Vidas de ${lado.nombre}`} className={`font-headline-lg text-[100px] md:text-[clamp(96px,13vw,168px)] leading-[0.85] font-semibold lining-nums ${mio ? 'text-primary' : 'text-[#eadfca]'}`}>{lado.vidas}</output>
    </span>
  )
  const centro = termino ? (
    <div role="status" className="h-full flex flex-col items-center justify-center text-center px-[22%]">
      <Icono nombre="crown" relleno className="text-[56px] md:text-[72px] text-primary" />
      <span className="font-headline-sm text-[28px] leading-8 font-semibold">Ganó</span>
      <strong className="max-w-full truncate font-headline-lg text-[44px] md:text-[64px] leading-[1.1] font-semibold text-primary">{gane ? yo.nombre : rival.nombre}</strong>
      <span className="pt-2 text-[15px] leading-[22px] whitespace-nowrap">
        {gane ? `${rival.nombre} se quedó sin vidas.` : 'Te quedaste sin vidas.'}{mesa.paraGanar > 1 && ` Quedó ${Math.max(yo.games, rival.games)} a ${Math.min(yo.games, rival.games)}.`}
      </span>
    </div>
  ) : (
    <div className="h-full flex flex-col md:flex-row items-center justify-between md:justify-center py-[26%] md:py-0">
      {numero(rival, false)}
      <Tiempo mesa={mesa} />
      {numero(yo, true)}
    </div>
  )
  const llenas = termino ? { yo: gane ? VIDAS : 0, rival: gane ? 0 : VIDAS } : { yo: yo.vidas, rival: rival.vidas }
  return (
    <section aria-label="La partida" className="fixed inset-0 z-[60] overflow-y-auto pt-safe pb-safe bg-[radial-gradient(80%_60%_at_50%_50%,#2b200d,#0e0e13)]">
      <div className="min-h-full max-w-[1240px] mx-auto px-4 md:px-12 pb-4 flex flex-col gap-3">
        <header className="grid grid-cols-[1fr_auto_1fr] items-center min-h-13 md:min-h-20">
          <span><button type="button" autoFocus onClick={volver} className={CLASE_VOLVER}><Icono nombre="arrow_back" className="text-[18px]" /> Volver</button></span>
          <h1 className="font-headline-sm text-[22px] md:text-[28px] font-semibold text-on-surface">{mesa.mesa && !mesa.corte ? `Mesa ${mesa.mesa}` : nombreRonda(mesa.etiqueta)}</h1>
          <span className="text-right">
            {!termino && toques.length > 0 && <button type="button" onClick={deshacer} className="min-h-11 font-body-sm text-body-sm text-primary underline">Deshacer</button>}
          </span>
        </header>
        <SinInternet />
        <ErrorFormulario error={vidas.error ?? games.error ?? reportar.error} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-x-56 md:px-12">
          <div className="order-2 md:order-1 md:col-span-2 justify-self-center -mx-4 md:mx-0 w-[min(100%+2rem,(100dvh-15rem)*0.7)] md:w-[min(100%,(100dvh-13rem)*2.2)]">
            {/* el óvalo parado va en el celular y el acostado en la compu; los números son los mismos */}
            <div className="relative">
              <Rueda parada {...llenas} className="md:hidden" />
              <Rueda {...llenas} className="hidden md:block" />
              <div className="absolute inset-0">{centro}</div>
            </div>
          </div>
          <div className="order-1 md:order-2">{botones(rival, false)}</div>
          <div className={`order-3 ${termino ? 'hidden' : ''}`}>{botones(yo, true)}</div>
          {termino && (
            <div className="order-3 md:col-span-2 grid grid-cols-2 gap-2 md:w-120 md:justify-self-center">
              <button type="button" onClick={deshacer} className={`${BOTON_PRINCIPAL} !min-h-14 !px-2 !bg-dorado-oscuro !text-on-surface border border-primary/60`}>Deshacer</button>
              <button type="button" disabled={reportar.isPending} onClick={() => reportar.mutate({ mios: yo.games, rival: rival.games })} className={`${BOTON_PRINCIPAL} !min-h-14 !px-2`}>Cargar resultado</button>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}

/** El reloj en el centro de la rueda; en el tiempo adicional, con los turnos. */
function Tiempo({ mesa }: { mesa: MiMesa }) {
  const cambiar = useTurno()
  const estado = useReloj(mesa.reloj)
  const adicional = estado?.fase === 'adicional' || estado?.fase === 'cumplido'
  const turno = mesa.turnoAdicional ?? 0
  const boton = 'w-11 h-10 text-xl text-on-surface disabled:opacity-40'
  const ronda = `${nombreRonda(mesa.etiqueta)}, ${mesa.paraGanar === 1 ? 'a 1' : 'a 3'}`
  return (
    <div className="flex flex-col items-center whitespace-nowrap">
      <span role="timer" className="font-headline-sm text-[34px] md:text-[48px] leading-none font-semibold text-on-surface lining-nums datos">{estado && estado.fase !== 'cumplido' ? mmss(estado.quedan) : '00:00'}</span>
      {adicional ? (
        <span className="flex items-center gap-0.5 font-body-sm text-body-sm text-on-surface">
          <button type="button" className={boton} disabled={turno === 0} onClick={() => cambiar.mutate(-1)} aria-label="Turno anterior">−</button>
          Turno {turno} de 6
          <button type="button" className={boton} disabled={turno === 6} onClick={() => cambiar.mutate(1)} aria-label="Turno siguiente">+</button>
        </span>
      ) : <span className="text-[13px] md:text-[15px] leading-5 text-on-surface-variant">{ronda}</span>}
    </div>
  )
}
