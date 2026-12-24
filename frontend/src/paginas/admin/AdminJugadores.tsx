// Admin → Jugadores: las cuentas, con sus sanciones y lo que jugaron. Desde cada una se le suma (o separa) lo que jugó
// sin cuenta. Sumar no borra nada: esos resultados pasan a contarse como suyos.

import { useState } from 'react'
import { Link } from 'react-router'
import { useCuentaDeJugador, useCuentasDeJugadores, useSepararJugador, useSinCuenta, useUnirJugadores } from '../../api/consultas'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { enFila } from '../../torneo/liga'
import { ALERTA, AVISO, BOTON_SECUNDARIO, ENLACE, SUBTITULO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { CampoBusqueda } from '../../ui/filtros'
import { coincide, delDia } from '../../ui/formato'
import { Campo, Selector } from '../tienda/campos'
import { Falla } from '../tienda/piezas'
import { Cabecera, Datos, Fila, Lista, LoJugado } from './lista'

const TEXTO = 'text-[15px] leading-[22px] text-on-surface-variant'
const contar = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`

export function AdminJugadores() {
  useTitulo('Jugadores')
  const cuentas = useCuentasDeJugadores()
  const [buscar, setBuscar] = useState('')
  const todas = cuentas.data ?? []
  const lista = todas.filter((j) => coincide(buscar, j.nombre, j.username, j.email))
  return (
    <div className="max-w-[820px] flex flex-col gap-4.5 md:gap-6">
      <div className="flex flex-col gap-1">
        <h1 className={TITULO}>Jugadores</h1>
        {cuentas.data && <span role="status" className="text-base leading-[22px] text-primary-fixed">{buscar.trim() ? `${lista.length} de ` : ''}{contar(todas.length, 'jugador', 'jugadores')}</span>}
      </div>
      <CampoBusqueda etiqueta="Nombre, usuario o email" texto="Nombre, usuario o email" valor={buscar} cambiar={setBuscar} />
      {cuentas.isPending ? <Cargando /> : cuentas.isError ? <MensajeError error={cuentas.error} reintentar={() => void cuentas.refetch()} />
        : !lista.length ? <p className={TEXTO}>No hay nadie con ese nombre.</p> : (
          <Lista etiqueta="Jugadores">
            {lista.map((j) => <Fila key={j.jugadorId} a={`${j.jugadorId}`} titulo={j.nombre} detalle={j.email ?? j.username}
              lado={j.sanciones ? contar(j.sanciones, 'sanción', 'sanciones') : ''} colorLado="text-primary-fixed" />)}
          </Lista>
        )}
    </div>
  )
}

export function AdminJugador() {
  const id = useIdParam('jugadorId')
  const cuenta = useCuentaDeJugador(id)
  const separar = useSepararJugador()
  const [aviso, setAviso] = useState('')
  const j = cuenta.data
  useTitulo(j?.nombre ?? 'Jugador')
  if (cuenta.isPending) return <Cargando />
  if (!j) return <MensajeError error={cuenta.error} reintentar={() => void cuenta.refetch()} />
  return (
    <div className="max-w-[820px] flex flex-col gap-7">
      <Cabecera volver="/admin/jugadores" que="Jugador" titulo={j.nombre} />
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      <Link to={`/jugadores/${j.jugadorId}`} className={`${BOTON_SECUNDARIO} md:self-start`}>Ver perfil</Link>
      <Datos datos={[['Usuario', j.username], ['Email', j.email], ['Cuenta creada', delDia(j.creadoEn)]]} />
      <section aria-label="Sanciones" className="flex flex-col gap-2.5">
        <h2 className={SUBTITULO}>Sanciones</h2>
        {!j.sanciones.length && <p className={TEXTO}>No tuvo ninguna.</p>}
        <ul>
          {j.sanciones.map((s) => (
            <li key={s.id} className="py-2.5 border-t border-surface-container-highest text-[15px] leading-[21px]">
              <strong className="block font-semibold text-primary-fixed">{s.texto}</strong>
              <span className="block break-words">{s.motivo}</span>
              <span className="block text-[13px] leading-[18px] text-outline">{s.evento}{s.ronda && `, ronda ${s.ronda}`}.{s.dia && ` ${delDia(s.dia)}`}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-7 md:gap-12 items-start">
        <LoJugado titulo="Lo que jugó" jugados={j.jugados} vacio="Todavía no jugó ningún evento." />
        <div className="min-w-0 flex flex-col gap-7">
          {j.sumados.length > 0 && (
            <section aria-label="Historiales sumados" className="flex flex-col gap-2.5">
              <h2 className={SUBTITULO}>Historiales sumados</h2>
              <ul>
                {j.sumados.map((s) => (
                  <li key={s.jugadorId} className="flex items-center justify-between gap-4 py-2.5 border-t border-surface-container-highest text-[15px] leading-5">
                    <span className="min-w-0"><strong className="font-semibold">{s.nombre}</strong>
                      <span className="block text-[13px] leading-[18px] text-outline">{[enFila(s.tiendas), contar(s.eventos, 'evento', 'eventos')].filter(Boolean).join(', ')}</span></span>
                    <button type="button" disabled={separar.isPending} aria-label={`Separar ${s.nombre}`} className={`${ENLACE} flex-none`}
                      onClick={() => separar.mutate(s.jugadorId, { onSuccess: () => setAviso(`Listo. ${s.nombre} quedó aparte de la cuenta de ${j.nombre}.`) })}>Separar</button>
                  </li>
                ))}
              </ul>
              <Falla error={separar.error} />
            </section>
          )}
          <Sumar jugadorId={j.jugadorId} listo={(nombre) => setAviso(`Listo. Los resultados de ${nombre} ahora son de ${j.nombre}.`)} />
        </div>
      </div>
    </div>
  )
}

function Sumar({ jugadorId, listo }: { jugadorId: number; listo: (nombre: string) => void }) {
  const sinCuenta = useSinCuenta().data ?? []
  const unir = useUnirJugadores()
  const [elegido, setElegido] = useState('')
  const [falta, setFalta] = useState(false)
  const enviar = () => {
    const quien = sinCuenta.find((s) => `${s.jugadorId}` === elegido)
    setFalta(!quien)
    if (quien) unir.mutate({ origenId: quien.jugadorId, destinoId: jugadorId }, { onSuccess: () => { setElegido(''); listo(quien.nombre) } })
  }
  return (
    <form aria-label="Sumar lo que jugó sin cuenta" onSubmit={(e) => { e.preventDefault(); enviar() }} className="flex flex-col gap-3 p-4 bg-surface-container-low">
      <Campo etiqueta="Sumar lo que jugó sin cuenta">{(id) => (
        <>
          <Selector id={id} valor={elegido} cambiar={(v) => { setElegido(v); setFalta(false); unir.reset() }}>
            <option value="">Elegí un nombre</option>
            {sinCuenta.map((s) => <option key={s.jugadorId} value={s.jugadorId}>{s.nombre}, {enFila(s.tiendas)}</option>)}
          </Selector>
          {falta && <span role="alert" className={ALERTA}>Elegí un nombre.</span>}
          <Falla error={unir.error} />
        </>
      )}</Campo>
      <button type="submit" disabled={unir.isPending} className={`${BOTON_SECUNDARIO} md:self-start`}>Sumar</button>
    </form>
  )
}
