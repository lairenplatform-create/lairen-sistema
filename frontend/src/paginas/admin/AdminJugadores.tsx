// Admin → Jugadores: unir dos registros que son la misma persona y separar las cuentas unidas.
// Unir no borra nada: la cuenta unida pasa a contarse como el principal y se puede separar.

import { useState } from 'react'
import { Link } from 'react-router'
import { useBuscarJugadores, useJugadoresUnidos, usePerfil, useSepararJugador, useUnirJugadores } from '../../api/consultas'
import type { JugadorBusqueda, JugadorUnido } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { diaCorto, inicial } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { useDemorado } from '../../ui/useDemorado'
import { claseCampo } from './estilos'
import { AvisoResultado, BotonPrincipal, CabeceraAdmin, Confirmar, Tarjeta, type Resultado } from './piezas'

export function AdminJugadores() {
  useTitulo('Admin · Jugadores')
  const [resultado, setResultado] = useState<Resultado>(null)

  return (
    <div className="flex flex-col gap-space-lg max-w-6xl">
      <CabeceraAdmin titulo="Jugadores"
        descripcion="Si alguien jugó con dos registros distintos (por ejemplo, uno cargado sin cuenta y después su cuenta), uní los registros: todos sus eventos y partidos pasan a contarse como el principal. No se borra nada y se puede separar." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <Unir avisar={setResultado} />
      <Unidos avisar={setResultado} />
    </div>
  )
}

function Unir({ avisar }: { avisar: (r: Resultado) => void }) {
  const [origen, setOrigen] = useState<JugadorBusqueda | null>(null)
  const [destino, setDestino] = useState<JugadorBusqueda | null>(null)
  const [confirmando, setConfirmando] = useState(false)
  const unir = useUnirJugadores()

  const confirmar = () => {
    unir.mutate({ origenId: origen!.id, destinoId: destino!.id }, {
      onSuccess: () => {
        setConfirmando(false)
        avisar({ tipo: 'ok', texto: <><strong>{origen!.nombre}</strong> ahora se cuenta como <strong>{destino!.nombre}</strong>.</> })
        setOrigen(null)
        setDestino(null)
      },
      onError: (error) => {
        setConfirmando(false)
        avisar({ tipo: 'error', error })
      },
    })
  }

  return (
    <Tarjeta titulo="Unir jugadores duplicados" icono="merge">
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-start gap-space-md">
        <ElegirJugador etiqueta="Cuenta duplicada (se une)" icono="person_remove" elegido={origen} elegir={setOrigen}
          excluir={destino?.id} />
        <span className="hidden md:flex self-center w-10 h-10 rounded-full bg-surface-container items-center justify-center text-primary-container">
          <Icono nombre="arrow_forward" />
        </span>
        <ElegirJugador etiqueta="Cuenta principal (queda)" icono="how_to_reg" elegido={destino} elegir={setDestino}
          excluir={origen?.id} />
      </div>
      <p className="flex items-start gap-2 font-body-sm text-body-sm text-outline">
        <Icono nombre="info" className="text-[14px] mt-0.5" />
        Las tablas se recalculan solas. Si la cuenta duplicada ya tenía otras unidas, pasan todas al principal.
      </p>
      <BotonPrincipal type="button" icono="merge" disabled={!origen || !destino} onClick={() => { avisar(null); setConfirmando(true) }}>
        Unir jugadores
      </BotonPrincipal>

      {confirmando && origen && destino && (
        <Confirmar titulo="¿Unir estos jugadores?" textoConfirmar="Unir" ocupado={unir.isPending}
          confirmar={confirmar} cancelar={() => setConfirmando(false)}>
          <LoQueJugaron unos={origen} otros={destino} />
          <p><strong className="text-on-surface">{origen.nombre}</strong> pasa a contarse como <strong className="text-on-surface">{destino.nombre}</strong> en todas las tablas, perfiles y cara a cara.</p>
          <p>No se borra nada: si te equivocaste, separalos desde la lista de cuentas unidas.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}

/** Los eventos de cada uno lado a lado, para ver que son la misma persona; marca las que jugaron los dos (B5). */
function LoQueJugaron({ unos, otros }: { unos: JugadorBusqueda; otros: JugadorBusqueda }) {
  const a = usePerfil(unos.id)
  const b = usePerfil(otros.id)
  if (a.isPending || b.isPending) return <Cargando texto="Buscando lo que jugó cada uno…" />
  const enComun = new Set((a.data?.historial ?? []).map((f) => f.eventoId)
    .filter((id) => b.data?.historial.some((f) => f.eventoId === id)))

  return (
    <div className="flex flex-col gap-space-sm">
      {enComun.size > 0 && (
        <p role="alert" className="font-body-md text-body-md text-error">
          Jugaron los dos el mismo evento: no pueden ser la misma persona.
        </p>
      )}
      <div className="grid grid-cols-2 gap-space-sm">
        {[{ j: unos, p: a.data }, { j: otros, p: b.data }].map(({ j, p }) => (
          <section key={j.id} aria-label={`Lo que jugó ${j.nombre}`} className="bg-surface-container-lowest p-space-sm min-w-0">
            <h3 className="font-label-sm text-label-sm uppercase tracking-widest text-outline truncate">{j.nombre}</h3>
            {!p?.historial.length ? (
              <p className="font-body-sm text-body-sm text-outline">Todavía no jugó ningún evento.</p>
            ) : (
              <ul className="flex flex-col font-body-sm text-body-sm max-h-48 overflow-y-auto">
                {p.historial.map((f) => (
                  <li key={f.eventoId} className={enComun.has(f.eventoId) ? 'text-error' : 'text-on-surface-variant'}>
                    {f.nombre ?? `Sem ${f.semana}`} · {f.tienda}{f.dia ? ` · ${diaCorto(f.dia)}` : ''} · {f.posicion}°
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}

/** Buscador para elegir un jugador (muestra el elegido con su posición y puntos). */
function ElegirJugador({ etiqueta, icono, elegido, elegir, excluir }: {
  etiqueta: string
  icono: string
  elegido: JugadorBusqueda | null
  elegir: (j: JugadorBusqueda | null) => void
  excluir?: number
}) {
  const [texto, setTexto] = useState('')
  const buscado = useDemorado(texto).trim()
  const busqueda = useBuscarJugadores(buscado)
  const opciones = buscado ? (busqueda.data ?? []).filter((j) => j.id !== excluir).slice(0, 6) : []

  return (
    <div role="group" aria-label={etiqueta} className="bg-surface-container-lowest p-space-md flex flex-col gap-space-sm min-w-0">
      <span className="flex items-center gap-1.5 font-label-sm text-label-sm uppercase tracking-widest text-primary">
        <Icono nombre={icono} className="text-[16px]" /> {etiqueta}
      </span>
      {elegido ? (
        <div className="flex items-center justify-between gap-space-sm bg-surface-container p-space-sm">
          <span className="flex items-center gap-space-sm min-w-0">
            <span className="w-9 h-9 shrink-0 bg-surface-container-high flex items-center justify-center font-serif text-secondary">{inicial(elegido.nombre)}</span>
            <span className="flex flex-col min-w-0">
              <span className="font-title-md text-title-md text-on-surface truncate">{elegido.nombre}</span>
              <span className="font-body-sm text-body-sm text-outline">
                {elegido.posicionGeneral ? `Puesto ${elegido.posicionGeneral} · ` : ''}{elegido.totalGeneral} pts · ID {elegido.id}
              </span>
            </span>
          </span>
          <button type="button" onClick={() => elegir(null)} aria-label={`Cambiar ${etiqueta.toLowerCase()}`} className="text-outline hover:text-on-surface">
            <Icono nombre="close" className="text-[18px]" />
          </button>
        </div>
      ) : (
        <>
          <span className="relative flex items-center">
            <Icono nombre="search" className="absolute left-3 text-outline text-[18px] pointer-events-none" />
            <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre…"
              aria-label={`Buscar ${etiqueta.toLowerCase()}`} className={claseCampo('pl-9')} />
          </span>
          {opciones.length > 0 && (
            <ul className="flex flex-col">
              {opciones.map((j) => (
                <li key={j.id}>
                  <button type="button" onClick={() => { elegir(j); setTexto('') }}
                    className="w-full flex items-center justify-between gap-2 px-2 py-2 text-left hover:bg-surface-container">
                    <span className="font-body-md text-body-md text-on-surface truncate">{j.nombre}</span>
                    <span className="font-body-sm text-body-sm text-outline shrink-0">{j.totalGeneral} pts</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {buscado && busqueda.isSuccess && opciones.length === 0 && (
            <span className="font-body-sm text-body-sm text-outline px-2">Nadie coincide con ese nombre.</span>
          )}
        </>
      )}
    </div>
  )
}

function Unidos({ avisar }: { avisar: (r: Resultado) => void }) {
  const unidos = useJugadoresUnidos()
  const separar = useSepararJugador()
  const [aSeparar, setASeparar] = useState<JugadorUnido | null>(null)

  const confirmar = () => {
    const j = aSeparar!
    separar.mutate(j.id, {
      onSuccess: () => {
        setASeparar(null)
        avisar({ tipo: 'ok', texto: <><strong>{j.nombre}</strong> vuelve a contarse por separado.</> })
      },
      onError: (error) => {
        setASeparar(null)
        avisar({ tipo: 'error', error })
      },
    })
  }

  return (
    <Tarjeta titulo="Cuentas unidas" icono="link" subtitulo="Se cuentan como su principal">
      {unidos.isPending ? (
        <Cargando />
      ) : unidos.isError ? (
        <MensajeError error={unidos.error} reintentar={() => void unidos.refetch()} />
      ) : !unidos.data?.length ? (
        <Vacio titulo="No hay cuentas unidas" />
      ) : (
        <ul className="flex flex-col divide-y divide-surface-container">
          {unidos.data.map((j) => (
            <li key={j.id} className="flex flex-wrap items-center justify-between gap-space-sm py-3">
              <span className="flex flex-wrap items-center gap-2 min-w-0 font-body-md text-body-md">
                <span className="text-on-surface font-semibold">{j.nombre}</span>
                <Icono nombre="arrow_forward" className="text-[16px] text-primary-container" />
                <Link to={`/jugadores/${j.principal.id}`} className="text-on-surface hover:text-primary">{j.principal.nombre}</Link>
              </span>
              <button type="button" onClick={() => { avisar(null); setASeparar(j) }}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-container hover:bg-surface-container-high font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant hover:text-on-surface">
                <Icono nombre="call_split" className="text-[16px]" /> Separar
              </button>
            </li>
          ))}
        </ul>
      )}

      {aSeparar && (
        <Confirmar titulo="¿Separar esta cuenta?" textoConfirmar="Separar" ocupado={separar.isPending}
          confirmar={confirmar} cancelar={() => setASeparar(null)}>
          <p><strong className="text-on-surface">{aSeparar.nombre}</strong> deja de contarse como <strong className="text-on-surface">{aSeparar.principal.nombre}</strong> y vuelve a tener sus propios puntos.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}
