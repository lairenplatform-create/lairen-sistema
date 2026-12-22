// Admin → Tiendas (B3): los pedidos de tiendas nuevas, para aprobarlos o rechazarlos con un motivo, y todas las
// tiendas. Las que se aprueban quedan fuera del torneo Entretienda: el torneo sigue siendo de las 3 de siempre.

import { useState, type FormEvent } from 'react'
import { usePausarTienda, usePedidosTienda, useSubirLogo, useResolverPedidoTienda, useTodasLasTiendas } from '../../api/consultas'
import type { PedidoTienda, TiendaDetalle } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { LogoTienda } from '../../ui/LogoTienda'
import { urlLogo } from '../../ui/tiendas'
import { botonChico, claseCampo } from './estilos'
import { AvisoResultado, CabeceraAdmin, Confirmar, Tarjeta, type Resultado } from './piezas'

type Avisar = (r: Resultado) => void

export function AdminTiendas() {
  useTitulo('Admin · Tiendas')
  const [resultado, setResultado] = useState<Resultado>(null)
  return (
    <div className="flex flex-col gap-space-lg">
      <CabeceraAdmin titulo="Tiendas"
        descripcion="Al aprobar una tienda, quien la pidió queda de dueño." />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-space-lg lg:gap-10 items-start">
        <Pedidos avisar={setResultado} />
        <Todas avisar={setResultado} />
      </div>
    </div>
  )
}

function Pedidos({ avisar }: { avisar: Avisar }) {
  const pedidos = usePedidosTienda()
  const resolver = useResolverPedidoTienda()
  const [aAprobar, setAAprobar] = useState<PedidoTienda | null>(null)
  const pendientes = pedidos.data?.filter((p) => p.estado === 'PENDIENTE').length ?? 0

  const aprobar = (p: PedidoTienda) => resolver.mutate({ id: p.id }, {
    onSuccess: () => avisar({ tipo: 'ok', texto: `Aprobada ${p.nombre}: ${p.quien} ya es su dueño y le avisamos por mail.` }),
    onError: (error) => avisar({ tipo: 'error', error }),
    onSettled: () => setAAprobar(null),
  })
  const rechazar = (p: PedidoTienda, motivo: string, listo: () => void) => resolver.mutate({ id: p.id, motivo }, {
    onSuccess: () => { listo(); avisar({ tipo: 'ok', texto: `Rechazado el pedido de ${p.nombre}. Le mandamos el motivo por mail.` }) },
    onError: (error) => avisar({ tipo: 'error', error }),
  })

  return (
    <Tarjeta titulo="Pedidos"
      subtitulo={pendientes ? `${pendientes} para revisar` : 'Ninguna tienda se publica hasta que la apruebes'}>
      {pedidos.isPending ? <Cargando /> : pedidos.isError ? (
        <MensajeError error={pedidos.error} reintentar={() => void pedidos.refetch()} />
      ) : pedidos.data.length === 0 ? (
        <Vacio titulo="No hay pedidos de tiendas por revisar." />
      ) : (
        <ul aria-label="Pedidos de tiendas" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest">
          {pedidos.data.map((p) => (
            <Pedido key={p.id} pedido={p} ocupado={resolver.isPending} aprobar={() => setAAprobar(p)}
              rechazar={(motivo, listo) => rechazar(p, motivo, listo)} />
          ))}
        </ul>
      )}
      {aAprobar && (
        <Confirmar titulo={`¿Aprobar ${aAprobar.nombre}?`} textoConfirmar="Aprobar" ocupado={resolver.isPending}
          confirmar={() => aprobar(aAprobar)} cancelar={() => setAAprobar(null)}>
          <p>Se crea la tienda y {aAprobar.quien} ({aAprobar.usuario}) queda de dueño, con el modo tienda.</p>
          <p>No entra al torneo Entretienda. El logo se lo cargás más adelante.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}

function Pedido({ pedido: p, ocupado, aprobar, rechazar }: {
  pedido: PedidoTienda
  ocupado: boolean
  aprobar: () => void
  rechazar: (motivo: string, listo: () => void) => void
}) {
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const espera = p.estado === 'PENDIENTE'
  const whatsapp = p.whatsapp.replace(/\D/g, '')

  const enviar = (e: FormEvent) => {
    e.preventDefault()
    if (motivo.trim()) rechazar(motivo.trim(), () => { setRechazando(false); setMotivo('') })
  }

  return (
    <li className="py-space-md flex flex-col gap-space-sm">
      <div className="flex flex-wrap items-start justify-between gap-space-sm">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-headline-sm text-headline-sm text-on-surface">{p.nombre}</span>
          <span className="font-body-sm text-body-sm text-outline">
            Juega los {p.diasJuego.join(', ')} · {p.direccion}, {[p.ciudad, p.provincia].filter(Boolean).join(', ')}
          </span>
          <span className="font-body-sm text-body-sm text-on-surface-variant">
            Lo pidió {p.quien} ({p.usuario} · {p.email})
          </span>
        </div>
        <span className={`font-body-sm text-body-sm font-semibold ${espera ? 'text-primary-fixed' : 'text-outline'}`}>
          {espera ? 'Para revisar' : 'Esperando que lo corrija'}
        </span>
      </div>
      <div className="flex flex-wrap gap-space-sm font-body-sm text-body-sm">
        <a href={`https://wa.me/${whatsapp}`} target="_blank" rel="noopener noreferrer"
          className="flex items-center gap-1 text-secondary hover:underline">
          <Icono nombre="chat" className="text-[16px]" /> WhatsApp {p.whatsapp}
        </a>
        {p.instagram && (
          <a href={`https://instagram.com/${p.instagram}`} target="_blank" rel="noopener noreferrer"
            className="flex items-center gap-1 text-secondary hover:underline">
            <Icono nombre="photo_camera" className="text-[16px]" /> @{p.instagram}
          </a>
        )}
      </div>
      {!espera && p.motivo && (
        <p className="font-body-sm text-body-sm text-on-surface-variant">Le pediste: {p.motivo}</p>
      )}
      {espera && !rechazando && (
        <div className="flex gap-space-sm">
          <button type="button" onClick={aprobar} disabled={ocupado} aria-label={`Aprobar ${p.nombre}`}
            className={BOTON_PRINCIPAL}>
            Aprobar
          </button>
          <button type="button" onClick={() => setRechazando(true)} disabled={ocupado} aria-label={`Rechazar ${p.nombre}`}
            className={BOTON_PELIGRO}>
            Rechazar
          </button>
        </div>
      )}
      {espera && rechazando && (
        <form onSubmit={enviar} className="flex flex-col gap-space-sm" aria-label={`Rechazar ${p.nombre}`}>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-on-surface">Motivo</span>
            <textarea value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={500} rows={2} autoFocus
              className={claseCampo()} placeholder="Qué tiene que corregir. Le llega por mail." />
          </label>
          <div className="flex gap-space-sm">
            <button type="submit" disabled={ocupado || !motivo.trim()} className={BOTON_PELIGRO}>
              Rechazar pedido
            </button>
            <button type="button" onClick={() => setRechazando(false)} className={BOTON_SECUNDARIO}>
              Volver
            </button>
          </div>
        </form>
      )}
    </li>
  )
}

function Todas({ avisar }: { avisar: Avisar }) {
  const tiendas = useTodasLasTiendas()
  const pausar = usePausarTienda()
  const subirLogo = useSubirLogo()
  const logo = (t: TiendaDetalle, archivo: File | undefined) => archivo && subirLogo.mutate({ id: t.id, logo: archivo }, {
    onSuccess: () => avisar({ tipo: 'ok', texto: `Listo el logo de ${t.nombre}.` }),
    onError: (error) => avisar({ tipo: 'error', error }),
  })
  const [aPausar, setAPausar] = useState<TiendaDetalle | null>(null)
  const cambiar = (t: TiendaDetalle, pausada: boolean) => pausar.mutate({ id: t.id, pausar: pausada }, {
    onSuccess: () => avisar({ tipo: 'ok', texto: pausada
      ? `Pausada ${t.nombre}: su equipo no entra al panel hasta que la reactives.`
      : `Reactivada ${t.nombre}: su equipo ya puede entrar al panel.` }),
    onError: (error) => avisar({ tipo: 'error', error }),
    onSettled: () => setAPausar(null),
  })
  return (
    <Tarjeta titulo="Todas las tiendas">
      {tiendas.isPending ? <Cargando /> : tiendas.isError ? (
        <MensajeError error={tiendas.error} reintentar={() => void tiendas.refetch()} />
      ) : (
        <ul aria-label="Tiendas" className="flex flex-col divide-y divide-surface-container-highest border-y border-surface-container-highest">
          {tiendas.data.map((t) => (
            <li key={t.id} className="py-3 flex flex-wrap items-center gap-2">
              <LogoTienda regla={t.regla} subido={urlLogo(t)} className="h-12 w-12" />
              <span className="flex flex-col min-w-36 flex-1">
                <span className="font-headline-sm text-headline-sm text-on-surface">{t.nombre}</span>
                <span className="font-body-sm text-body-sm text-outline truncate">
                  {[t.diaJuego && `Juega los ${t.diaJuego}`, t.ciudad ?? t.provincia].filter(Boolean).join(' · ')}
                </span>
              </span>
              <label className={`${botonChico} cursor-pointer ${subirLogo.isPending ? 'opacity-50 pointer-events-none' : ''}`}>
                Logo
                <input type="file" accept="image/png,image/jpeg,image/webp" aria-label={`Subir el logo de ${t.nombre}`}
                  className="sr-only" onChange={(e) => { logo(t, e.target.files?.[0]); e.target.value = '' }} />
              </label>
              {t.pausada ? (
                <>
                  <span className="font-body-sm text-body-sm font-semibold text-error">
                    Pausada
                  </span>
                  <button type="button" disabled={pausar.isPending} onClick={() => cambiar(t, false)}
                    aria-label={`Reactivar ${t.nombre}`} className={botonChico}>Reactivar</button>
                </>
              ) : (
                <button type="button" disabled={pausar.isPending} onClick={() => setAPausar(t)}
                  aria-label={`Pausar ${t.nombre}`} className={botonChico}>Pausar</button>
              )}
            </li>
          ))}
        </ul>
      )}
      {aPausar && (
        <Confirmar titulo={`¿Pausar ${aPausar.nombre}?`} textoConfirmar="Pausar" ocupado={pausar.isPending}
          confirmar={() => cambiar(aPausar, true)} cancelar={() => setAPausar(null)}>
          <p>Su equipo pierde el modo tienda hasta que la reactives. No se borra nada.</p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}
