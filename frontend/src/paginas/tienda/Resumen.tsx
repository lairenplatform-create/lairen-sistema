// Panel de la tienda → Resumen: el próximo evento (o el que se juega ahora), los que siguen y cómo va su liga.

import { useState } from 'react'
import { Link } from 'react-router'
import { useAvisarSinMazo, useEventosDeMiTienda, useListaEvento, useMisLigas, useRondas, useResumenLiga, useTiendasActivas } from '../../api/consultas'
import type { EventoDeTienda, Liga, Rondas } from '../../api/tipos'
import { usePuede, useSesion } from '../../api/useSesion'
import { mmss, useTiempo } from '../../componentes/evento/reloj'
import { TextoFecha } from '../../componentes/TarjetaLiga'
import { useTitulo } from '../../layout/useTitulo'
import { esDelTop, porJugar } from '../../torneo/evento'
import { Arcos, ArcosCupo } from '../../ui/Arcos'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, ENLACE, filaClara, SUBTITULO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { ArcoTienda } from '../../ui/LogoTienda'
import { urlLogo } from '../../ui/tiendas'
import { FilaProximo } from './Eventos'
import { Falla } from './piezas'

const DESPUES_A_LA_VISTA = 4
const NUEVO = '/admin/tienda/eventos/nuevo'
const TARJETA = 'flex flex-col gap-4.5 md:gap-5.5 p-4 md:px-8 md:py-7 bg-[linear-gradient(120deg,#3d2e10,#1b1b20_70%)]'
const NOMBRE = 'font-headline-md text-[28px] md:text-4xl leading-[1.15] font-semibold'

export function Resumen() {
  const mia = useSesion()?.tienda
  useTitulo(`${mia?.nombre ?? 'Tienda'} · Resumen`)
  const tienda = useTiendasActivas().data?.find((t) => t.id === mia?.id)
  const eventos = useEventosDeMiTienda()
  const ligas = (useMisLigas().data ?? []).filter((l) => l.estado === 'APROBADO' && !l.cerrada)
  const [proximo, ...despues] = porJugar(eventos.data ?? [])
  const viejos = useEventosDeMiTienda({ terminados: true, enabled: eventos.data?.length === 0 }) // sin nada por jugar: ¿es nueva o ya jugó?
  const nueva = eventos.data?.length === 0 && viejos.data?.length === 0

  return (
    <div className="flex flex-col gap-7 md:gap-9">
      <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4.5">
        <div className="flex items-center gap-4 md:gap-6 min-w-0">
          <ArcoTienda medida={{ arco: 'w-16 h-[78px] md:w-21 md:h-[104px]', logo: 'h-11 w-11 md:h-15 md:w-15' }} regla={tienda?.regla} subido={tienda && urlLogo(tienda)} />
          <h1 className={TITULO}>{tienda?.nombre ?? mia?.nombre}</h1>
        </div>
        {!nueva && <Link to={NUEVO} className={proximo?.estado === 'EN_CURSO' ? BOTON_SECUNDARIO : BOTON_PRINCIPAL}>Crear evento</Link>}
      </header>
      {eventos.isPending || (eventos.data?.length === 0 && viejos.isPending) ? <Cargando /> : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} /> : nueva ? <Arrancar /> : (
        <div className={`grid grid-cols-1 gap-9 items-start ${ligas.length ? 'lg:grid-cols-[minmax(0,1fr)_330px] lg:gap-14' : ''}`}>
          <div className="min-w-0 flex flex-col gap-9">
            {!proximo ? <p className="text-[15px] text-on-surface-variant">No tenés eventos por jugar.</p>
              : proximo.estado === 'EN_CURSO' ? <EnVivo evento={proximo} /> : <Proximo evento={proximo} />}
            {despues.length > 0 && (
              <section aria-label="Después" className="flex flex-col gap-3.5 md:gap-4">
                <h2 className={SUBTITULO}>Después</h2>
                <ul className="flex flex-col gap-1">{despues.slice(0, DESPUES_A_LA_VISTA).map((e) => <li key={e.id}><FilaProximo evento={e} /></li>)}</ul>
              </section>
            )}
          </div>
          {ligas.length > 0 && (
            <section aria-label="Tus ligas" className="flex flex-col gap-3.5 md:gap-4">
              <h2 className={SUBTITULO}>{ligas.length === 1 ? 'Tu liga' : 'Tus ligas'}</h2>
              {ligas.map((l) => <MiLiga key={l.id} liga={l} />)}
            </section>
          )}
        </div>
      )}
    </div>
  )
}

/** La tienda recién aprobada, sin ningún evento. */
function Arrancar() {
  const esDueno = usePuede('EQUIPO') // la página y el equipo son del dueño
  const pasos = [
    ...(esDueno ? [
      { titulo: 'Armá tu página', texto: 'Logo, dirección, horarios y redes.', boton: 'Mi página', to: '/admin/tienda/pagina' },
      { titulo: 'Sumá a tu equipo', texto: 'Quiénes cargan eventos y quiénes arbitran.', boton: 'Equipo', to: '/admin/tienda/equipo' },
    ] : []),
    { titulo: 'Creá tu primer evento', texto: 'Un torneo suelto o una liga de varias fechas.', boton: 'Crear evento', to: NUEVO },
  ]
  return (
    <div className="max-w-[820px] flex flex-col gap-5">
      <p className="text-[15px] leading-[22px] text-on-surface-variant">Tu tienda ya está aprobada y aparece en la lista. Para arrancar:</p>
      <ol className="flex flex-col gap-1">
        {pasos.map((p, i) => {
          const ultimo = i === pasos.length - 1
          return (
            <li key={p.titulo} className={`flex flex-col md:flex-row md:items-center gap-3 md:gap-5 p-4 md:p-5 ${ultimo ? 'bg-[linear-gradient(120deg,#3d2e10,#1b1b20_70%)]' : 'bg-surface-container-low'}`}>
              <span className="flex-1 flex items-center gap-4">
                <span className="flex-none w-6.5 font-headline-md text-[28px] font-semibold text-primary lining-nums">{i + 1}</span>
                <span>
                  <strong className="block font-headline-sm text-[22px] leading-[1.2] font-semibold">{p.titulo}</strong>
                  <span className="block pt-1 text-sm leading-5 text-on-surface-variant">{p.texto}</span>
                </span>
              </span>
              <Link to={p.to} className={ultimo ? BOTON_PRINCIPAL : BOTON_SECUNDARIO}>{p.boton}</Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}

function Proximo({ evento: e }: { evento: EventoDeTienda }) {
  const lista = useListaEvento(e.id).data
  const avisar = useAvisarSinMazo(e.id)
  const [veo, setVeo] = useState(false)
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  const anotados = lista?.anotados ?? []
  const sinMazo = e.pideLista ? anotados.filter((i) => !i.deckList) : []
  const [ahora] = useState(Date.now) // shortcut: el plazo se mira al abrir, no se actualiza solo si vence con la pantalla abierta
  const aTiempo = !e.listaHasta || Date.parse(e.listaHasta) > ahora
  return (
    <section aria-label="Lo próximo" className={TARJETA}>
      <div className="flex flex-col gap-1.5">
        <span className="text-[15px] leading-5 text-primary-fixed">{m ? `${m.largo}, ${m.hora}` : 'Sin día'}</span>
        <h2 className={NOMBRE}>{e.nombre}</h2>
      </div>
      {!e.publicado ? <span className="text-[15px] font-semibold">Inscripción sin abrir</span> : e.cupo !== null && (
        <div className="flex flex-col gap-2.5">
          <ArcosCupo anotados={e.anotados} cupo={e.cupo} />
          <span className="text-[15px] font-semibold">{e.anotados} de {e.cupo} anotados</span>
        </div>
      )}
      {sinMazo.length > 0 && (
        <div className="flex items-center justify-between gap-4 pt-3 border-t border-[#5a4620]">
          <span role="status" className="text-[15px] leading-[22px]">
            {avisar.isSuccess ? (sinMazo.length === 1 ? `Le avisamos a ${sinMazo[0].nombre}.` : `Les avisamos a los ${sinMazo.length} que no mandaron el mazo.`)
              : sinMazo.length === 1 ? '1 todavía no mandó el mazo.' : `${sinMazo.length} todavía no mandaron el mazo.`}
          </span>
          {aTiempo && !avisar.isSuccess && <button type="button" disabled={avisar.isPending} onClick={() => avisar.mutate()} className={`${ENLACE} flex-none`}>{sinMazo.length === 1 ? 'Avisarle' : 'Avisarles'}</button>}
        </div>
      )}
      <Falla error={avisar.error} />
      {veo && (
        <ul aria-label="Anotados" className="border-b border-[#5a4620]">
          {anotados.map((i) => (
            <li key={i.id} className="flex items-center justify-between gap-4 py-2.5 border-t border-[#5a4620] text-[15px] leading-5">
              <span className="min-w-0 truncate font-semibold">{i.nombre}</span>
              {e.pideLista && <span className={`flex-none text-sm ${i.deckList ? 'text-outline' : 'text-primary'}`}>{i.deckList ? 'Mazo enviado' : 'Sin mazo'}</span>}
            </li>
          ))}
        </ul>
      )}
      <div className="flex gap-2">
        {anotados.length > 0 && <button type="button" aria-expanded={veo} onClick={() => setVeo(!veo)} className={`${BOTON_SECUNDARIO} max-md:flex-auto`}>{veo ? 'Ocultar' : 'Ver anotados'}</button>}
        <Link to={`/admin/tienda/eventos/${e.id}${e.publicado ? '' : '/editar'}`} className={`${BOTON_SECUNDARIO} max-md:flex-auto`}>Abrir</Link>
      </div>
    </section>
  )
}

function EnVivo({ evento: e }: { evento: EventoDeTienda }) {
  const rondas = useRondas(e.id).data
  return (
    <section aria-label="En vivo" className={TARJETA}>
      <div className="flex flex-col gap-1.5">
        <span className="flex items-center gap-2 text-[15px] leading-5 text-primary-fixed"><Icono nombre="local_fire_department" className="text-[20px]" />En vivo</span>
        <h2 className={NOMBRE}>{e.nombre}</h2>
      </div>
      {rondas && rondas.rondas.length > 0 && <Ahora datos={rondas} />}
      <Link to={`/admin/tienda/eventos/${e.id}`} className={`${BOTON_PRINCIPAL} md:self-start`}>Ir al evento</Link>
    </section>
  )
}

function Ahora({ datos }: { datos: Rondas }) {
  const ultima = datos.rondas.at(-1)!
  const top = esDelTop(ultima)
  const tiempo = useTiempo(datos, top)
  const mesas = ultima.mesas.filter((m) => m.b)
  const faltan = mesas.filter((m) => m.enJuego)
  return (
    <>
      <dl className="flex flex-wrap gap-x-7 md:gap-x-14 gap-y-3">
        {[
          ['Ronda', top ? ultima.etiqueta : `${ultima.etiqueta} de ${datos.evento.rondasSuizas}`],
          [tiempo.fase === 'libre' ? 'Van' : 'Quedan', mmss(tiempo.quedan)],
          ['Resultados', `${mesas.length - faltan.length} de ${mesas.length}`],
        ].map(([que, valor]) => (
          <div key={que}>
            <dt className="text-[13px] leading-[18px] text-on-surface-variant">{que}</dt>
            <dd className="font-headline-md text-[30px] md:text-[40px] leading-[1.15] font-semibold lining-nums datos">{valor}</dd>
          </div>
        ))}
      </dl>
      {faltan.length > 0 && (
        <ul aria-label="Mesas sin resultado">
          {faltan.map((m) => (
            <li key={m.partidoId} className="flex items-center justify-between gap-4 py-3 border-t border-[#5a4620] text-[15px] leading-5">
              <span className="min-w-0"><strong className="block font-semibold">Mesa {m.mesa}</strong><span className="block text-sm text-on-surface-variant">{m.a.nombre} y {m.b!.nombre}</span></span>
              <span className="flex-none font-semibold text-on-surface-variant">Falta el resultado</span>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

function MiLiga({ liga }: { liga: Liga }) {
  const filas = useResumenLiga(liga.id).data?.filas ?? []
  return (
    <Link to={`/admin/tienda/ligas/${liga.id}`} className={`flex flex-col gap-2.5 p-4 md:p-5 transition-colors ${filaClara(false)}`}>
      <span className="font-headline-sm text-[22px] leading-[1.2]">{liga.nombre}</span>
      <Arcos liga={liga} />
      <TextoFecha liga={liga} />
      {filas.length > 0 && (
        <ol>
          {filas.slice(0, 3).map((f) => (
            <li key={f.jugadorId} className="flex items-center gap-3 py-2.5 border-t border-surface-container-highest text-[15px] leading-5">
              <span className="w-7 text-outline">{f.posicion}.º</span>
              <span className={`flex-1 min-w-0 flex items-center gap-2 font-semibold ${f.posicion === 1 ? 'text-primary' : ''}`}><span className="truncate">{f.nombre}</span>{f.posicion === 1 && <Icono nombre="crown" relleno className="text-[18px]" />}</span>
              <span className="text-on-surface-variant">{f.total} puntos</span>
            </li>
          ))}
        </ol>
      )}
    </Link>
  )
}
