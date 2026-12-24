// Admin → Tiendas: todas, para buscarlas y pausarlas o reactivarlas. Las nuevas se aprueban en Pendientes.

import { useState } from 'react'
import { useEquipos, usePausarTienda, useTodasLasTiendas } from '../../api/consultas'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { AVISO, BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError, Vacio } from '../../ui/Estados'
import { CampoBusqueda } from '../../ui/filtros'
import { cuandoJuega, dondeQueda, heraldica, lugarDe, urlLogo } from '../../ui/tiendas'
import { Falla } from '../tienda/piezas'
import { Arco, Cabecera, Datos, Fila, Lista } from './lista'
import { coincide } from '../../ui/formato'

const logoDe = (t: Parameters<typeof urlLogo>[0] & { regla: Parameters<typeof heraldica>[0] }) => urlLogo(t) ?? heraldica(t.regla).logo

export function AdminTiendas() {
  useTitulo('Tiendas')
  const tiendas = useTodasLasTiendas()
  const [buscar, setBuscar] = useState('')
  const lista = tiendas.data?.filter((t) => !t.convencion && coincide(buscar, t.nombre, t.direccion)) ?? []
  return (
    <div className="max-w-[820px] flex flex-col gap-4.5 md:gap-6">
      <h1 className={TITULO}>Tiendas</h1>
      <CampoBusqueda etiqueta="Nombre o dirección" texto="Nombre o dirección" valor={buscar} cambiar={setBuscar} />
      {tiendas.isPending ? <Cargando /> : tiendas.isError ? <MensajeError error={tiendas.error} reintentar={() => void tiendas.refetch()} />
        : !lista.length ? <p className="text-[15px] leading-[22px] text-on-surface-variant">No hay ninguna tienda con ese nombre.</p> : (
          <Lista etiqueta="Tiendas">
            {lista.map((t) => <Fila key={t.id} a={`${t.id}`} titulo={t.nombre} detalle={dondeQueda(t)} lado={t.pausada ? 'Pausada' : ''} colorLado="text-error" antes={<Arco nombre={t.nombre} logo={logoDe(t)} />} />)}
          </Lista>
        )}
    </div>
  )
}

export function AdminTienda() {
  const id = useIdParam('tiendaId')
  const tiendas = useTodasLasTiendas()
  const duenos = useEquipos().data?.filter((m) => m.tiendaId === id && m.rol === 'DUENO') ?? []
  const pausar = usePausarTienda()
  const [seguro, setSeguro] = useState(false)
  const [aviso, setAviso] = useState('')
  const t = tiendas.data?.find((x) => x.id === id)
  useTitulo(t?.nombre ?? 'Tienda')
  if (tiendas.isPending) return <Cargando />
  if (tiendas.isError) return <MensajeError error={tiendas.error} reintentar={() => void tiendas.refetch()} />
  if (!t) return <Vacio titulo="No existe esa tienda" />
  const cambiar = (pausada: boolean) => pausar.mutate({ id: t.id, pausar: pausada },
    { onSuccess: () => { setSeguro(false); setAviso(pausada ? 'Tienda pausada.' : 'Tienda activa otra vez.') } })
  return (
    <div className="max-w-[820px] flex flex-col gap-7">
      <Cabecera volver="/admin/tiendas" que={t.pausada ? 'Tienda pausada' : 'Tienda activa'} titulo={t.nombre} antes={<Arco nombre={t.nombre} logo={logoDe(t)} grande />} />
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      <Datos datos={[['Dirección', t.direccion], ['Lugar', lugarDe(t)], ['Días', cuandoJuega(t.diaJuego)?.slice('Juega '.length).replace(/^l/, 'L')],
        ['Dueño', duenos.map((d) => [d.username, d.email].filter(Boolean).join(', ')).join('; ')]]} />
      <Falla error={pausar.error} />
      {t.pausada ? <button type="button" disabled={pausar.isPending} onClick={() => cambiar(false)} className={`${BOTON_PRINCIPAL} md:self-start`}>Reactivar tienda</button>
        : !seguro ? <button type="button" onClick={() => { setSeguro(true); setAviso('') }} className={`${BOTON_PELIGRO} md:self-start`}>Pausar tienda</button> : (
          <div role="alertdialog" aria-label={`¿Pausás ${t.nombre}?`} className="flex flex-col gap-3.5 p-4 bg-surface-container-low">
            <p className="text-[15px] leading-[22px]">¿Pausás {t.nombre}? Deja de aparecer en la lista y no puede crear eventos. Los que ya publicó se juegan igual y no se borra ningún resultado.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={pausar.isPending} onClick={() => cambiar(true)} className={`${BOTON_PELIGRO} flex-[1_1_120px]`}>Sí, pausarla</button>
              <button type="button" onClick={() => setSeguro(false)} className={`${BOTON_SECUNDARIO} flex-[1_1_120px]`}>Cancelar</button>
            </div>
          </div>
        )}
    </div>
  )
}
