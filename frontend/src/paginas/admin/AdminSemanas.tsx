// Admin → Semanas: cómo está cada semana (qué tienda ya tiene su evento), marcar un evento como no jugado,
// y crear o borrar semanas. No tiene export propio en Stitch: usa las piezas del panel.
// Las semanas se arman a partir de los eventos (el back no lista semanas vacías).

import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useBorrarSemana, useCrearSemana, useEventos, useMarcarNoJugada, useTiendas } from '../../api/consultas'
import type { Tienda } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { EstadoEvento } from '../../ui/EstadoEvento'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Campo, Confirmar, Tarjeta, type Resultado } from './piezas'

interface NoJugada {
  semana: number
  tienda: Tienda
}

export function AdminSemanas() {
  useTitulo('Admin · Semanas')
  const [resultado, setResultado] = useState<Resultado>(null)
  const [noJugada, setNoJugada] = useState<NoJugada | null>(null)
  const marcar = useMarcarNoJugada()

  const confirmarNoJugada = () => {
    const { semana, tienda } = noJugada!
    marcar.mutate({ semana, tiendaId: tienda.id }, {
      onSuccess: () => {
        setNoJugada(null)
        setResultado({ tipo: 'ok', texto: <><strong>{tienda.nombre}</strong> quedó como no jugada en la semana {semana}.</> })
      },
      onError: (error) => {
        setNoJugada(null)
        setResultado({ tipo: 'error', error })
      },
    })
  }

  return (
    <div className="flex flex-col gap-space-lg max-w-6xl">
      <CabeceraAdmin titulo="Semanas"
        descripcion="Cada semana tiene un evento por tienda. Si una tienda no hizo su evento y no lo va a recuperar, marcalo como no jugado: vale 0 para todos en la general. Si lo recupera más adelante, no lo marques: cargalo desde Eventos con el número de esta semana." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <EstadoSemanas marcarNoJugada={setNoJugada} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-space-lg items-start">
        <FormNoJugada avisar={setResultado} pedir={setNoJugada} />
        <FormCrear avisar={setResultado} />
        <FormBorrar avisar={setResultado} />
      </div>

      {noJugada && (
        <Confirmar titulo="¿Marcar como no jugada?" textoConfirmar="Marcar no jugada" ocupado={marcar.isPending}
          confirmar={confirmarNoJugada} cancelar={() => setNoJugada(null)}>
          <p><strong className="text-on-surface">{noJugada.tienda.nombre}</strong> no hizo su evento en la <strong className="text-on-surface">semana {noJugada.semana}</strong>.</p>
          <p>Ese evento vale 0 para todos en la tabla general. En la tabla de {noJugada.tienda.nombre} no cuenta. Si te equivocaste, se borra desde Eventos.</p>
          <p className="text-on-surface"><strong>Si lo van a recuperar otra semana, no lo marques:</strong> cuando se juegue, cargalo desde Eventos con la semana {noJugada.semana}.</p>
        </Confirmar>
      )}
    </div>
  )
}

/** Grilla semana × tienda con el estado de cada evento. */
function EstadoSemanas({ marcarNoJugada }: { marcarNoJugada: (n: NoJugada) => void }) {
  const { data: tiendas = [] } = useTiendas()
  const eventos = useEventos()
  const semanas = [...new Set((eventos.data ?? []).flatMap((f) => f.semana ?? []))].sort((a, b) => b - a)

  return (
    <Tarjeta titulo="Estado de las semanas" icono="date_range" subtitulo="Un evento por tienda">
      {eventos.isPending ? (
        <Cargando />
      ) : eventos.isError ? (
        <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
      ) : semanas.length === 0 ? (
        <Vacio titulo="Todavía no hay semanas">Se crean solas al cargar el primer evento.</Vacio>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[36rem]">
            <thead>
              <tr className="text-outline font-label-sm text-label-sm uppercase tracking-widest">
                <th scope="col" className="py-2 pr-space-md">Semana</th>
                {tiendas.map((t) => (
                  <th key={t.id} scope="col" className="py-2 pr-space-md">
                    <span className="flex items-center gap-1.5"><LogoTienda regla={t.regla} className="h-4 w-4" />{t.nombre}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container">
              {semanas.map((s) => (
                <tr key={s}>
                  <th scope="row" className="py-3 pr-space-md font-title-md text-title-md text-on-surface">Semana {s}</th>
                  {tiendas.map((t) => {
                    const f = eventos.data!.find((x) => x.semana === s && x.tiendaId === t.id)
                    return (
                      <td key={t.id} className="py-3 pr-space-md">
                        {f ? (
                          f.estado === 'NO_JUGADA' ? <EstadoEvento estado="NO_JUGADA" /> : (
                            <Link to={`/eventos/${f.id}`} className="hover:underline"><EstadoEvento estado={f.estado} /></Link>
                          )
                        ) : (
                          <span className="flex flex-wrap items-center gap-2"
                            title="Si se va a recuperar, no lo marques: cargalo después con esta semana">
                            <span className="font-label-sm text-label-sm uppercase tracking-widest text-outline">Pendiente</span>
                            <button type="button" onClick={() => marcarNoJugada({ semana: s, tienda: t })}
                              className="px-2 py-1 bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
                              No se jugó
                            </button>
                          </span>
                        )}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-space-md flex items-start gap-2 font-body-sm text-body-sm text-on-surface-variant">
            <Icono nombre="info" className="text-[18px] text-outline" />
            <span><strong className="text-on-surface">Pendiente</strong> = esa tienda todavía no tiene evento. Si se va a recuperar, no lo marques: cargalo después con esta semana.</span>
          </p>
        </div>
      )}
    </Tarjeta>
  )
}

function FormNoJugada({ avisar, pedir }: { avisar: (r: Resultado) => void; pedir: (n: NoJugada) => void }) {
  const { data: tiendas = [] } = useTiendas()
  const [semana, setSemana] = useState('')
  const [tiendaId, setTiendaId] = useState('')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    avisar(null)
    pedir({ semana: Number(semana), tienda: tiendas.find((t) => t.id === Number(tiendaId))! })
  }
  return (
    <Tarjeta titulo="Evento no jugado" icono="event_busy">
      <form onSubmit={enviar} className="flex flex-col gap-space-md">
        <Campo etiqueta="Semana" ayuda="Si la semana no existe, se crea. Solo si no se va a recuperar.">
          <input type="number" min={1} required value={semana} onChange={(e) => setSemana(e.target.value)} className={claseCampo()} />
        </Campo>
        <Campo etiqueta="Tienda">
          <select value={tiendaId} onChange={(e) => setTiendaId(e.target.value)} required className={claseCampo()}>
            <option value="" disabled>Elegí la tienda…</option>
            {tiendas.map((t) => <option key={t.id} value={t.id}>{t.nombre}</option>)}
          </select>
        </Campo>
        <BotonPrincipal type="submit" icono="event_busy" disabled={!semana || !tiendaId}>Marcar no jugada</BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

function FormCrear({ avisar }: { avisar: (r: Resultado) => void }) {
  const crear = useCrearSemana()
  const [numero, setNumero] = useState('')
  const enviar = (e: FormEvent) => {
    e.preventDefault()
    avisar(null)
    crear.mutate(Number(numero), {
      onSuccess: (s) => {
        avisar({ tipo: 'ok', texto: <>Semana <strong>{s.numero}</strong> creada.</> })
        setNumero('')
      },
      onError: (error) => avisar({ tipo: 'error', error }),
    })
  }
  return (
    <Tarjeta titulo="Nueva semana" icono="add_circle">
      <form onSubmit={enviar} className="flex flex-col gap-space-md">
        <Campo etiqueta="Número" ayuda="Casi nunca hace falta: al cargar un evento, su semana se crea sola.">
          <input type="number" min={1} required value={numero} onChange={(e) => setNumero(e.target.value)} className={claseCampo()} />
        </Campo>
        <BotonPrincipal type="submit" icono="add" ocupado={crear.isPending} disabled={!numero}>Crear semana</BotonPrincipal>
      </form>
    </Tarjeta>
  )
}

function FormBorrar({ avisar }: { avisar: (r: Resultado) => void }) {
  const borrar = useBorrarSemana()
  const [numero, setNumero] = useState('')
  const [confirmando, setConfirmando] = useState(false)
  const confirmar = () => {
    borrar.mutate(Number(numero), {
      onSuccess: () => {
        setConfirmando(false)
        avisar({ tipo: 'ok', texto: <>Semana <strong>{numero}</strong> borrada.</> })
        setNumero('')
      },
      onError: (error) => {
        setConfirmando(false)
        avisar({ tipo: 'error', error })
      },
    })
  }
  return (
    <Tarjeta titulo="Borrar semana vacía" icono="delete">
      <form onSubmit={(e) => { e.preventDefault(); avisar(null); setConfirmando(true) }} className="flex flex-col gap-space-md">
        <Campo etiqueta="Número" ayuda="Solo si no tiene eventos (primero borralas desde Eventos).">
          <input type="number" min={1} required value={numero} onChange={(e) => setNumero(e.target.value)} className={claseCampo()} />
        </Campo>
        <button type="submit" disabled={!numero}
          className="self-start flex items-center gap-2 px-5 py-2.5 bg-surface-container hover:bg-error-container/50 text-error font-label-md text-label-md uppercase tracking-wider disabled:opacity-50">
          <Icono nombre="delete" className="text-[18px]" /> Borrar semana
        </button>
      </form>
      {confirmando && (
        <Confirmar titulo="¿Borrar la semana?" textoConfirmar="Borrar semana" peligro ocupado={borrar.isPending}
          confirmar={confirmar} cancelar={() => setConfirmando(false)}>
          <p>Se borra la <strong className="text-on-surface">semana {numero}</strong>. Si tiene eventos cargados, el servidor no la deja borrar.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}
