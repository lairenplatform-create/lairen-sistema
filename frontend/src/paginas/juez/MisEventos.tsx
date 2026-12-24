// Modo juez → Mis eventos: lo que se juega ahora, a qué lo invitaron y lo que sigue. "En curso" sin nada en juego también cae acá.

import { useState } from 'react'
import { Link } from 'react-router'
import { useEventosDeMiTienda, useMisArbitrajes, useResponderArbitraje, useRondas } from '../../api/consultas'
import type { EventoDeTienda, JuezEvento, Rondas } from '../../api/tipos'
import { useTiempo } from '../../componentes/evento/reloj'
import { DiaEvento } from '../../componentes/FilaEvento'
import { useTitulo } from '../../layout/useTitulo'
import { esDelTop, porJugar, rondaDe } from '../../torneo/evento'
import { AVISO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara, SUBTITULO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { Falla } from '../tienda/piezas'

const RUTA = '/admin/tienda/eventos'

export function EnCurso() {
  useTitulo('En curso')
  return (
    <div className="flex flex-col">
      <h1 className={TITULO}>En curso</h1>
      <Vacio titulo="No hay ningún evento en juego"><Link to={RUTA} className={`${BOTON_SECUNDARIO} mt-4`}>Ver mis eventos</Link></Vacio>
    </div>
  )
}

export function MisEventos() {
  useTitulo('Mis eventos')
  const eventos = useEventosDeMiTienda()
  const [aviso, setAviso] = useState('')
  const lista = porJugar(eventos.data ?? [])
  const enVivo = lista.filter((e) => e.estado === 'EN_CURSO')
  const despues = lista.filter((e) => e.estado !== 'EN_CURSO')
  return (
    <div className="max-w-[820px] flex flex-col gap-6 md:gap-8">
      <h1 className={TITULO}>Mis eventos</h1>
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      {enVivo.map((e) => <EnVivo key={e.id} evento={e} />)}
      <Invitaciones avisar={setAviso} />
      {eventos.isPending ? <Cargando /> : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
        : !lista.length ? <Vacio titulo="No tenés eventos para arbitrar" /> : despues.length > 0 && (
          <section aria-label="Después" className="flex flex-col gap-3">
            <h2 className={SUBTITULO}>Después</h2>
            <ul className="flex flex-col gap-1">
              {despues.map((e) => (
                <li key={e.id}>
                  <Link to={`${RUTA}/${e.id}`} className={`flex items-center gap-4 md:gap-6 p-3.5 md:p-4.5 transition-colors ${filaClara(false)}`}>
                    <DiaEvento inicio={e.inicio} dia={e.dia} />
                    <span className="flex-1 min-w-0">
                      <span className="block font-headline-sm text-xl md:text-[23px] leading-[1.2] text-on-surface">{e.nombre}</span>
                      <span className="block pt-1 text-sm leading-[19px] text-on-surface-variant">{[e.tienda, e.inicio && momentoArgentina(e.inicio).hora].filter(Boolean).join(', ')}</span>
                    </span>
                    <Icono nombre="chevron_right" className="text-outline" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
    </div>
  )
}

function EnVivo({ evento: e }: { evento: EventoDeTienda }) {
  const rondas = useRondas(e.id).data
  return (
    <section aria-label={e.nombre} className="flex flex-col gap-4.5 md:gap-5.5 p-4 md:px-8 md:py-7 bg-[linear-gradient(120deg,#3d2e10,#1b1b20_70%)]">
      <div className="flex flex-col gap-1.5">
        <span className="inline-flex items-center gap-2 text-[15px] leading-5 text-primary-fixed"><Icono nombre="local_fire_department" className="text-[20px]" />En vivo</span>
        <h2 className="font-headline-md text-[28px] md:text-4xl leading-[1.15] font-semibold">{e.nombre}</h2>
        <span className="text-[15px] leading-5 text-on-surface-variant">{e.tienda}{rondaDe(e)}</span>
      </div>
      {rondas && rondas.rondas.length > 0 && <Alerta datos={rondas} />}
      <Link to={`${RUTA}/${e.id}`} className={`${BOTON_PRINCIPAL} md:self-start`}>Ir al evento</Link>
    </section>
  )
}

function Alerta({ datos }: { datos: Rondas }) {
  const ultima = datos.rondas.at(-1)!
  const { fase } = useTiempo(datos, esDelTop(ultima))
  const faltan = ultima.mesas.filter((m) => m.b && m.enJuego).length
  const texto = !faltan ? 'Ya están todos los resultados' : fase === 'mazo' ? 'Están viendo los mazos' : faltan === 1 ? 'Falta 1 resultado' : `Faltan ${faltan} resultados`
  return <strong className="text-base leading-[22px] font-semibold">{texto}</strong>
}

function Invitaciones({ avisar }: { avisar: (texto: string) => void }) {
  const pendientes = (useMisArbitrajes().data ?? []).filter((j) => !j.aceptado)
  const responder = useResponderArbitraje()
  if (!pendientes.length) return null
  const contestar = (j: JuezEvento, acepta: boolean) => responder.mutate({ id: j.id, acepta },
    { onSuccess: () => avisar(acepta ? `Listo. Arbitrás ${nombre(j)}.` : 'Listo. Le avisamos al admin.') })
  return (
    <section aria-label="Te invitaron a arbitrar" className="flex flex-col gap-3">
      <h2 className={SUBTITULO}>Te invitaron a arbitrar</h2>
      <Falla error={responder.error} />
      <ul className="flex flex-col gap-1">
        {pendientes.map((j) => {
          const m = momentoArgentina(j.inicio)
          return (
            <li key={j.id} className="flex flex-col gap-4 p-4 md:p-5 bg-surface-container-low shadow-[inset_3px_0_0_var(--color-primary)]">
              <div className="flex flex-col gap-1 text-[15px] leading-[21px] text-on-surface-variant">
                <strong className="font-headline-sm text-2xl md:text-[26px] leading-[1.2] font-semibold text-on-surface">{j.evento ?? `Evento de ${j.tienda}`}</strong>
                <span>{m.largo}, {m.hora}</span>
                <span>{[j.tienda, j.direccion?.split(',')[0]].filter(Boolean).join(', ')}</span>
              </div>
              <div className="flex gap-2">
                <button type="button" disabled={responder.isPending} aria-label={`Aceptar arbitrar ${nombre(j)}`} onClick={() => contestar(j, true)} className={`${BOTON_PRINCIPAL} flex-1 md:max-w-[220px]`}>Aceptar</button>
                <button type="button" disabled={responder.isPending} aria-label={`No puedo arbitrar ${nombre(j)}`} onClick={() => contestar(j, false)} className={`${BOTON_SECUNDARIO} flex-1 md:max-w-[220px]`}>No puedo</button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

const nombre = (j: JuezEvento) => j.evento ?? `el evento de ${j.tienda}`
