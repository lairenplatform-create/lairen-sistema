// Enviar mazo (/eventos/:id/mazo): el jugador anotado pega su mazo tal cual (B8: la app no lo revisa) hasta el plazo
// del evento. Lo ven los jueces y, si el evento tiene los 5 minutos (B9), su rival; nunca el público.

import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useAnotarme, useMisInscripciones } from '../api/consultas'
import type { Evento, MiInscripcion } from '../api/tipos'
import { useSesion } from '../api/useSesion'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { cuantasCartas } from '../torneo/evento'
import { BOTON_PRINCIPAL } from '../ui/clases'
import { Cargando } from '../ui/Estados'
import { momentoArgentina } from '../ui/formato'
import { Volver } from '../ui/Volver'
import { ErrorFormulario } from './cuenta/piezas'
import { NoEncontrada } from './Errores'

export function EnviarMazo() {
  useTitulo('Enviar mazo')
  const id = useIdParam('eventoId')
  const sesion = useSesion()
  const mias = useMisInscripciones({ enabled: !!sesion?.modos.jugador })
  // el mail "Mandar el mazo" trae acá, muchas veces sin la sesión abierta
  if (!sesion) return <Navigate to="/entrar" replace state={{ volverA: `/eventos/${id}/mazo` }} />
  if (mias.isLoading) return <Cargando />
  const mia = mias.data?.find((m) => m.evento.id === id)
  return mia?.evento.pideLista ? <Formulario mia={mia} /> : <NoEncontrada />
}

/** null = hasta que empieza. */
const cerro = (e: Evento) => e.estado !== 'PROXIMA' || (e.listaHasta !== null && Date.parse(e.listaHasta) <= Date.now())

function Formulario({ mia: { evento: e, deckList } }: { mia: MiInscripcion }) {
  const navegar = useNavigate()
  const { lista } = useAnotarme(e.id)
  const [texto, setTexto] = useState(deckList ?? '')
  const [falta, setFalta] = useState(false)
  const [cerrado] = useState(() => cerro(e))
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  const hasta = e.listaHasta ? momentoArgentina(e.listaHasta) : null
  const volver = `/eventos/${e.id}`

  return (
    <div className="contenedor py-5 md:py-space-xl">
      <form noValidate className="max-w-[720px] flex flex-col gap-4" onSubmit={(ev) => {
        ev.preventDefault()
        if (!texto.trim()) setFalta(true)
        else lista.mutate(texto, { onSuccess: () => navegar(volver) })
      }}>
        <Volver to={volver} />
        <div>
          <h1 className="font-headline-lg-mobile text-[34px] leading-10 md:font-headline-lg md:text-headline-lg font-semibold text-on-surface">Enviar mazo</h1>
          <p className="text-[15px] leading-[22px] text-on-surface-variant">{e.nombre}.{m && ` ${m.largo}, ${m.hora}.`}</p>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="mazo" className="text-[15px] font-semibold text-on-surface">Pegá tu mazo</label>
            <span role="status" className="font-body-md text-body-md text-on-surface-variant">{cuantasCartas(texto)}</span>
          </div>
          <textarea id="mazo" rows={13} maxLength={5000} spellCheck={false} aria-describedby="ayuda-mazo" aria-invalid={falta} readOnly={cerrado}
            placeholder={'4 Nombre de la carta\n4 Nombre de la carta\n2 Nombre de la carta'} value={texto}
            onChange={(ev) => { setTexto(ev.target.value); setFalta(false) }}
            className={`p-3.5 bg-surface-container-lowest border ${falta ? 'border-error' : 'border-outline'} text-on-surface text-base leading-[26px] placeholder:text-outline`} />
          <span id="ayuda-mazo" className="font-body-md text-body-md text-on-surface-variant">Pegalo como lo arma tu aplicación.</span>
          {falta && <p role="alert" className="font-body-md text-body-md text-error">Pegá tu mazo antes de enviarlo.</p>}
        </div>
        <ErrorFormulario error={lista.error} />
        {!cerrado && <button type="submit" disabled={lista.isPending} className={BOTON_PRINCIPAL}>Enviar mazo</button>}
        <p className="font-body-md text-body-md text-on-surface-variant">
          {e.verMazo ? 'Lo ven los jueces, y tu rival durante los 5 minutos antes de cada partida.' : 'Lo ven solo los jueces.'}{' '}
          {cerrado ? 'Ya no se puede cambiar: si hace falta, hablá con el juez.'
            : hasta ? `Podés cambiarlo hasta el ${hasta.largo.toLowerCase()} a las ${hasta.hora}.` : 'Podés cambiarlo hasta que arranque.'}
        </p>
      </form>
    </div>
  )
}
