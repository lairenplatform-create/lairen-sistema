// B16: la página de una liga. Cerrada (B18), la tabla es la final guardada.

import { Link } from 'react-router'
import { ApiError } from '../api/cliente'
import { useTablaLiga, useTiendasActivas } from '../api/consultas'
import { PremiosEvento } from '../componentes/evento/PremiosEvento'
import { TextoFecha } from '../componentes/TarjetaLiga'
import { VistaLiga } from '../componentes/VistaLiga'
import { useIdParam, useTitulo } from '../layout/useTitulo'
import { fechasDe, reglasEnNumeros, renglonesDe } from '../torneo/liga'
import { Arcos } from '../ui/Arcos'
import { Cargando, MensajeError } from '../ui/Estados'
import { LogoTienda } from '../ui/LogoTienda'
import { urlLogo } from '../ui/tiendas'
import { NoEncontrada } from './Errores'

export function Liga() {
  const id = useIdParam('ligaId')
  const tabla = useTablaLiga(id)
  const { data: tiendas } = useTiendasActivas()
  useTitulo(tabla.data?.liga.nombre ?? 'Liga')

  if (id === undefined || (tabla.error instanceof ApiError && tabla.error.status === 404)) return <NoEncontrada />
  if (tabla.isPending) return <Cargando texto="Cargando la liga…" />
  if (tabla.isError) return <MensajeError error={tabla.error} reintentar={() => void tabla.refetch()} />
  const { liga, ajustes } = tabla.data
  const tienda = tiendas?.find((t) => t.id === liga.tiendaId)
  const enCurso = liga.fechas.findIndex((f) => f.estado === 'EN_CURSO')
  const n = enCurso >= 0 ? enCurso : liga.fechas.findIndex((f) => f.estado === 'PROXIMA')
  const fecha = liga.fechas[n]

  return (
    <VistaLiga titulo={liga.nombre}
      donde={<><Link to={`/tiendas/${liga.tiendaId}`} className="hover:underline">{liga.tienda}</Link>{tienda?.provincia && `, ${tienda.provincia}`}</>}
      logo={<LogoTienda regla={tienda?.regla} subido={tienda && urlLogo(tienda)} className="h-16 w-16 md:h-26 md:w-26" />}
      avance={<><Arcos liga={liga} grande /><TextoFecha liga={liga} /></>}
      tablas={[{ nombre: liga.nombre, filas: renglonesDe(tabla.data), reglas: reglasEnNumeros(liga.reglas) }]}
      fechas={fechasDe(tabla.data)}
      proxima={fecha && (fecha.publicado || fecha.estado === 'EN_CURSO') && !liga.cerrada ? { eventoId: fecha.id, titulo: `Fecha ${n + 1}`, rotulo: 'Próxima fecha', inicio: fecha.inicio, enCurso: fecha.estado === 'EN_CURSO' } : null}
      descripcion={liga.descripcion}
      sumaExtra={<>
        {liga.propias.length > 0 && <div className="flex flex-col gap-1.5">{liga.propias.map((t, i) => <p key={i} className="text-on-surface-variant">{t}</p>)}</div>}
        {ajustes.length > 0 && (
        <section>
          <h2 className="pb-2 font-headline-sm text-[22px] font-semibold">Ajustes</h2>
          <ul aria-label="Ajustes">
            {ajustes.map((a) => (
              <li key={a.id} className="py-3 border-t border-surface-container-highest">
                <span className={a.puntos > 0 ? 'text-primary' : 'text-error'}>{a.puntos > 0 ? '+' : ''}{a.puntos}</span> {a.jugador}
                <span className="text-on-surface-variant">. {a.motivo}</span>
              </li>
            ))}
          </ul>
        </section>
        )}
        <PremiosEvento premios={liga.premios} />
      </>} />
  )
}
