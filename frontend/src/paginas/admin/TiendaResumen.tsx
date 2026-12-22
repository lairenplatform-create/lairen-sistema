// Panel de la tienda → Resumen: el próximo evento con sus anotados, los que siguen y cómo van sus ligas.

import { Link } from 'react-router'
import { useEventosDeMiTienda, useListaEvento, useMisLigas, useTablaLiga, useTiendasActivas } from '../../api/consultas'
import type { EventoAdmin, Liga } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { DiaEvento } from '../../componentes/FilaEvento'
import { TextoFecha } from '../../componentes/TarjetaLiga'
import { useTitulo } from '../../layout/useTitulo'
import { porJugar } from '../../torneo/evento'
import { Arcos, ArcosCupo } from '../../ui/Arcos'
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, filaClara } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { momentoArgentina } from '../../ui/formato'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { urlLogo } from '../../ui/tiendas'

const DESPUES_A_LA_VISTA = 4

export function TiendaResumen() {
  const mia = useSesion()?.tienda
  useTitulo(`${mia?.nombre ?? 'Tienda'} · Resumen`)
  const tienda = useTiendasActivas().data?.find((t) => t.id === mia?.id)
  const eventos = useEventosDeMiTienda()
  const ligas = (useMisLigas().data ?? []).filter((l) => l.estado === 'APROBADO' && !l.cerrada)
  const [proximo, ...despues] = porJugar(eventos.data ?? [])

  return (
    <div className="flex flex-col gap-space-lg">
      <header className="flex flex-wrap items-center justify-between gap-space-md">
        <div className="flex items-center gap-5 min-w-0">
          <LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-16 w-16 md:h-20 md:w-20" />
          <h1 className="font-headline-lg-mobile text-headline-lg-mobile md:font-headline-lg md:text-headline-lg text-on-surface">{mia?.nombre}</h1>
        </div>
        <Link to="/admin/tienda/eventos/nuevo" className={BOTON_PRINCIPAL}>Crear evento</Link>
      </header>
      <div className={`grid grid-cols-1 gap-space-xl items-start ${ligas.length ? 'lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-12' : ''}`}>
        <div className="flex flex-col gap-space-lg min-w-0">
          {eventos.isPending ? <Cargando /> : eventos.isError ? <MensajeError error={eventos.error} reintentar={() => void eventos.refetch()} />
            : proximo ? <Proximo evento={proximo} />
              : <Vacio titulo="No tenés eventos por jugar">Creá uno y compartí el link para que se anoten.</Vacio>}
          {despues.length > 0 && (
            <section aria-label="Después" className="flex flex-col gap-space-sm">
              <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">Después</h2>
              <ul className="flex flex-col gap-1">
                {despues.slice(0, DESPUES_A_LA_VISTA).map((e) => (
                  <li key={e.id}>
                    <Link to={`/admin/tienda/eventos/${e.id}`} className={`flex items-center gap-4 md:gap-5.5 p-4 md:px-5 transition-colors ${filaClara(false)}`}>
                      <DiaEvento inicio={e.inicio} dia={e.dia} />
                      <span className="flex-1 min-w-0">
                        <span className="block font-headline-sm text-headline-sm text-on-surface">{e.nombre}</span>
                        <span className="block font-body-sm text-body-sm text-on-surface-variant">{e.inicio && `${momentoArgentina(e.inicio).hora} hs, `}{e.cupo} lugares</span>
                      </span>
                      <Icono nombre="chevron_right" className="text-outline" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {ligas.length > 0 && (
          <section aria-label="Tus ligas" className="flex flex-col gap-space-sm">
            <h2 className="font-headline-sm text-2xl font-semibold text-on-surface">{ligas.length === 1 ? 'Tu liga' : 'Tus ligas'}</h2>
            {ligas.map((l) => <MiLiga key={l.id} liga={l} />)}
          </section>
        )}
      </div>
    </div>
  )
}

function Proximo({ evento: e }: { evento: EventoAdmin }) {
  const lista = useListaEvento(e.id).data
  const m = e.inicio ? momentoArgentina(e.inicio) : null
  const enCurso = e.estado === 'EN_CURSO'
  const anotados = lista?.anotados.length ?? 0
  const sinMazo = e.pideLista ? lista?.anotados.filter((i) => !i.deckList).length ?? 0 : 0
  const ruta = `/admin/tienda/eventos/${e.id}`
  return (
    <section aria-label="Lo próximo" className="flex flex-col gap-4 p-space-md md:p-7 bg-gradient-to-br from-secondary-container to-surface-container-low to-60%">
      <div className="flex flex-col gap-1">
        <span className="text-[15px] font-semibold text-primary-fixed">{enCurso ? 'Se juega ahora' : m ? `${m.largo}, ${m.hora}` : 'Sin día'}</span>
        <h2 className="font-headline-md text-[32px] leading-10 font-semibold text-on-surface">{e.nombre}</h2>
      </div>
      {lista && e.cupo !== null && (
        <div className="flex flex-col gap-2">
          <ArcosCupo anotados={anotados} cupo={e.cupo} />
          <span className="text-[15px] font-semibold text-on-surface">{anotados} de {e.cupo} anotados{lista.espera.length > 0 && `, ${lista.espera.length} en espera`}</span>
        </div>
      )}
      {!enCurso && sinMazo > 0 && (
        <p className="pt-4 border-t border-outline-variant text-[15px] text-on-surface">
          {sinMazo === 1 ? '1 todavía no mandó el mazo.' : `${sinMazo} todavía no mandaron el mazo.`}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {enCurso && <Link to={`${ruta}/rondas`} className={BOTON_PRINCIPAL}>Ir a las rondas</Link>}
        <Link to={ruta} className={BOTON_SECUNDARIO}>Ver anotados</Link>
        <Link to={`/eventos/${e.id}`} className={BOTON_SECUNDARIO}>Página pública</Link>
      </div>
    </section>
  )
}

function MiLiga({ liga }: { liga: Liga }) {
  const filas = useTablaLiga(liga.id).data?.filas ?? []
  return (
    <Link to={`/ligas/${liga.id}`} className={`flex flex-col gap-2.5 p-5 transition-colors ${filaClara(false)}`}>
      <span className="font-headline-sm text-headline-sm text-on-surface">{liga.nombre}</span>
      <Arcos liga={liga} />
      <TextoFecha liga={liga} />
      {filas.slice(0, 3).map((f) => (
        <span key={f.jugadorId} className="flex items-center gap-3 pt-2.5 border-t border-surface-container-highest text-[15px]">
          <span className="w-7 text-outline">{f.posicion}.º</span>
          <span className={`flex-1 min-w-0 truncate font-semibold ${f.posicion === 1 ? 'text-primary' : 'text-on-surface'}`}>{f.nombre}</span>
          <span className="text-on-surface-variant">{f.total} puntos</span>
        </span>
      ))}
    </Link>
  )
}
