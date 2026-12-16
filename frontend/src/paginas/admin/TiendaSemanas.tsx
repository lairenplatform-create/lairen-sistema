// Panel de una tienda → Semanas: en qué semanas ya tiene evento y cuáles le faltan, y "No se jugó"
// para las que no va a recuperar. Las semanas las crea el admin (o se crean solas al cargar un evento).

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useEventos, useEventosDeMiTienda, useNoJugadaMiTienda } from '../../api/consultas'
import { useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { EstadoEvento } from '../../ui/EstadoEvento'
import { diaCorto } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta, type Resultado } from './piezas'

export function TiendaSemanas() {
  const tienda = useSesion()?.tienda
  useTitulo(`${tienda?.nombre ?? 'Tienda'} · Semanas`)
  const [resultado, setResultado] = useState<Resultado>(null)
  const [noJugada, setNoJugada] = useState<number | null>(null)
  const marcar = useNoJugadaMiTienda()

  const confirmar = () => {
    const semana = noJugada!
    marcar.mutate(semana, {
      onSuccess: () => {
        setNoJugada(null)
        setResultado({ tipo: 'ok', texto: <>La <strong>semana {semana}</strong> quedó como no jugada.</> })
      },
      onError: (error) => {
        setNoJugada(null)
        setResultado({ tipo: 'error', error })
      },
    })
  }

  return (
    <div className="flex flex-col gap-space-lg max-w-4xl">
      <CabeceraAdmin titulo="Semanas"
        descripcion="Cada semana tu tienda tiene un evento. Si no lo hiciste y no lo vas a recuperar, marcalo como no jugado: vale 0 para todos en la general. Si lo recuperás más adelante, no lo marques: cargalo desde Eventos con el número de esta semana." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <EstadoSemanas marcarNoJugada={setNoJugada} />
      <FormNoJugada pedir={(s) => { setResultado(null); setNoJugada(s) }} />

      {noJugada !== null && (
        <Confirmar titulo="¿Marcar como no jugada?" textoConfirmar="Marcar no jugada" ocupado={marcar.isPending}
          confirmar={confirmar} cancelar={() => setNoJugada(null)}>
          <p><strong className="text-on-surface">{tienda?.nombre}</strong> no hizo su evento en la <strong className="text-on-surface">semana {noJugada}</strong>.</p>
          <p>Ese evento vale 0 para todos en la tabla general. En la tabla de la tienda no cuenta. Si te equivocaste, se borra desde Eventos.</p>
          <p className="text-on-surface"><strong>Si lo vas a recuperar otra semana, no lo marques:</strong> cuando se juegue, cargalo desde Eventos con la semana {noJugada}.</p>
        </Confirmar>
      )}
    </div>
  )
}

function EstadoSemanas({ marcarNoJugada }: { marcarNoJugada: (semana: number) => void }) {
  const todas = useEventos()
  const propias = useEventosDeMiTienda()
  const semanas = [...new Set((todas.data ?? []).flatMap((f) => f.semana ?? []))].sort((a, b) => b - a)

  return (
    <Tarjeta titulo="Estado de las semanas" icono="date_range" subtitulo="Tu evento en cada semana">
      {todas.isPending || propias.isPending ? (
        <Cargando />
      ) : todas.isError || propias.isError ? (
        <MensajeError error={todas.error ?? propias.error} reintentar={() => { void todas.refetch(); void propias.refetch() }} />
      ) : semanas.length === 0 ? (
        <Vacio titulo="Todavía no hay semanas">Se crean solas al cargar el primer evento.</Vacio>
      ) : (
        <>
          <ul aria-label="Semanas" className="flex flex-col divide-y divide-surface-container">
            {semanas.map((s) => {
              const f = propias.data!.find((x) => x.semana === s)
              return (
                <li key={s} className="flex flex-wrap items-center justify-between gap-space-sm py-3">
                  <span className="font-title-md text-title-md text-on-surface">Semana {s}</span>
                  {f ? (
                    <span className="flex items-center gap-space-sm">
                      <span className="font-body-sm text-body-sm text-outline">{diaCorto(f.dia)}</span>
                      {f.estado === 'NO_JUGADA' ? <EstadoEvento estado="NO_JUGADA" /> : (
                        <Link to={`/eventos/${f.id}`} className="hover:underline"><EstadoEvento estado={f.estado} /></Link>
                      )}
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Pendiente</span>
                      <button type="button" onClick={() => marcarNoJugada(s)}
                        className="px-2 py-1 bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
                        No se jugó
                      </button>
                    </span>
                  )}
                </li>
              )
            })}
          </ul>
          <p className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface-variant">
            <Icono nombre="info" className="text-[18px] text-outline" />
            <span><strong className="text-on-surface">Pendiente</strong> = todavía no tenés evento esa semana. Si se va a recuperar, no lo marques: cargalo después con esta semana.</span>
          </p>
        </>
      )}
    </Tarjeta>
  )
}

function FormNoJugada({ pedir }: { pedir: (semana: number) => void }) {
  const [semana, setSemana] = useState('')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    pedir(Number(semana))
  }
  return (
    <Tarjeta titulo="Evento no jugado" icono="event_busy" subtitulo="Para una semana que todavía no aparece arriba">
      <form onSubmit={enviar} className="flex flex-col sm:flex-row sm:items-end gap-space-md">
        <Campo etiqueta="Semana" ayuda="Si la semana no existe, se crea. Solo si no se va a recuperar.">
          <input type="number" min={1} required value={semana} onChange={(e) => setSemana(e.target.value)} className={claseCampo()} />
        </Campo>
        <BotonPrincipal type="submit" icono="event_busy" disabled={!semana}>Marcar no jugada</BotonPrincipal>
      </form>
    </Tarjeta>
  )
}
