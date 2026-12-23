// Los premios del evento y los que suman los jueces, con el evento en juego (B12): por puesto o aparte (un sorteo).

import { useState } from 'react'
import { useEvento, usePremioJuez } from '../../api/consultas'
import type { EventoAdmin, Premio, Rondas } from '../../api/tipos'
import { rangoPremio } from '../../torneo/evento'
import { hastaDe } from '../../torneo/formulario'
import { ALERTA, AVISO, BOTON_SECUNDARIO, ENLACE, SUBTITULO } from '../../ui/clases'
import { Campo, clase, Selector } from '../tienda/campos'
import { Falla } from '../tienda/piezas'

const paraQuien = ({ desde, hasta, delJuez }: Premio) =>
  desde === null ? 'Aparte' : delJuez && desde === 1 && hasta! > 1 ? `Top ${hasta}` : rangoPremio({ desde, hasta: hasta! })

export function Premios({ evento, jugadores }: { evento: EventoAdmin; jugadores: Rondas['jugadores'] }) {
  const premios = useEvento(evento.id).data?.premios
  const cambiar = usePremioJuez(evento.id)
  const [aviso, setAviso] = useState('')
  const deLaTienda = premios?.filter((p) => !p.delJuez) ?? []
  const delJuez = premios?.filter((p) => p.delJuez) ?? []
  const enJuego = evento.estado === 'EN_CURSO'
  const fila = (p: Premio) => (
    <li key={p.id} className="flex items-baseline gap-3.5 py-3 border-t border-surface-container-highest text-[15px] leading-[21px]">
      <span className="flex-none w-28 font-headline-sm text-xl leading-none font-semibold whitespace-nowrap text-primary lining-nums">{paraQuien(p)}</span>
      <span className="flex-1 min-w-0 break-words">{p.descripcion}{p.jugador && <span className="block text-[13px] leading-[18px] text-primary-fixed">{p.jugador}</span>}</span>
      {p.delJuez && enJuego && (
        <button type="button" disabled={cambiar.isPending} aria-label={`Quitar ${p.descripcion}`} className={`${ENLACE} flex-none self-center`}
          onClick={() => cambiar.mutate({ quitar: p.id }, { onSuccess: () => setAviso('Premio quitado.') })}>Quitar</button>
      )}
    </li>
  )
  return (
    <section aria-label="Premios" className="flex flex-col gap-3.5">
      <h2 className={SUBTITULO}>Premios</h2>
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      {deLaTienda.length ? <ol aria-label="De la tienda">{deLaTienda.map(fila)}</ol>
        : premios && <p className="text-[15px] leading-[22px] text-on-surface-variant">La tienda no puso premios.</p>}
      {delJuez.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="pt-2 text-[15px] leading-5 font-semibold">Los que sumaron los jueces</h3>
          <ol aria-label="De los jueces">{delJuez.map(fila)}</ol>
        </div>
      )}
      <Falla error={cambiar.error} />
      {enJuego && <Sumar jugadores={jugadores} ocupado={cambiar.isPending}
        sumar={(sumar, listo) => cambiar.mutate({ sumar }, { onSuccess: () => { setAviso(`Listo. Sumaste ${sumar.descripcion}.`); listo() } })} />}
    </section>
  )
}

type Nuevo = { desde: number | null; hasta: number | null; jugadorId: number | null; descripcion: string }

function Sumar({ jugadores, ocupado, sumar }: { jugadores: Rondas['jugadores']; ocupado: boolean; sumar: (p: Nuevo, listo: () => void) => void }) {
  const [para, setPara] = useState('1')
  const [hasta, setHasta] = useState('')
  const [jugadorId, setJugadorId] = useState('')
  const [texto, setTexto] = useState('')
  const [revisar, setRevisar] = useState(false)
  const aparte = para === 'aparte'
  const puesto = hastaDe({ para, hasta, texto })
  const error = !texto.trim() ? 'Escribí el premio.' : !aparte && !(Number.isInteger(puesto) && puesto >= 1) ? 'Escribí hasta qué puesto llega.' : ''
  const enviar = () => {
    setRevisar(true)
    if (error) return
    sumar({
      desde: aparte ? null : /^\d+$/.test(para) ? puesto : 1, hasta: aparte ? null : puesto,
      jugadorId: aparte && jugadorId ? Number(jugadorId) : null, descripcion: texto.trim(),
    }, () => { setTexto(''); setHasta(''); setJugadorId(''); setRevisar(false) })
  }
  return (
    <form aria-label="Sumar un premio" noValidate onSubmit={(e) => { e.preventDefault(); enviar() }} className="flex flex-col gap-3.5 p-4 bg-surface-container-low">
      <h2 className="font-headline-sm text-2xl leading-[1.2] font-semibold">Sumar un premio</h2>
      <p className="text-sm leading-5 text-on-surface-variant">Se suma a lo que puso la tienda. Lo ven los jugadores y la tienda.</p>
      <Campo etiqueta="Para quién">{(id) => (
        <Selector id={id} valor={para} cambiar={setPara}>
          {['1', '2', '3', '4'].map((n) => <option key={n} value={n}>{n}.º</option>)}
          {['4', '8', '16', '32'].map((n) => <option key={n} value={`t${n}`}>Top {n}</option>)}
          <option value="otro">Otro top</option>
          <option value="aparte">Aparte, no va por puesto</option>
        </Selector>
      )}</Campo>
      {para === 'otro' && <Campo etiqueta="Hasta el puesto">{(id) => <input id={id} type="number" inputMode="numeric" min={1} value={hasta} onChange={(e) => setHasta(e.target.value)} className={clase(revisar && !!error)} />}</Campo>}
      {aparte && (
        <Campo etiqueta="Quién lo ganó (opcional)">{(id) => (
          <Selector id={id} valor={jugadorId} cambiar={setJugadorId}>
            <option value="">Todavía nadie</option>
            {jugadores.map((j) => <option key={j.jugadorId} value={j.jugadorId}>{j.nombre}</option>)}
          </Selector>
        )}</Campo>
      )}
      <Campo etiqueta="Premio">{(id) => (
        <>
          <input id={id} autoComplete="off" maxLength={120} placeholder={aparte ? 'Ej.: sorteo de un playmat' : 'Ej.: una carta promo'} value={texto} onChange={(e) => setTexto(e.target.value)} className={clase(revisar && !texto.trim())} />
          {revisar && error && <span role="alert" className={ALERTA}>{error}</span>}
        </>
      )}</Campo>
      <button type="submit" disabled={ocupado} className={`${BOTON_SECUNDARIO} md:self-start`}>Sumar premio</button>
    </form>
  )
}
