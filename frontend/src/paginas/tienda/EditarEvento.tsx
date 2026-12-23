// Crear un evento de la tienda (/admin/tienda/eventos/nuevo) o cambiar uno que no empezó (/:eventoId/editar).
// Se puede guardar sin publicar: los jugadores no lo ven hasta que se abre la inscripción.

import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { useEventosDeMiTienda, useGuardarEvento, useListaEvento, useMisLigas, usePremiosMiTienda } from '../../api/consultas'
import type { InscripcionesTienda, Liga, Premio } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useIdParam, useTitulo } from '../../layout/useTitulo'
import { ALERTA, BOTON_PRINCIPAL, ENLACE, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { momentoArgentina } from '../../ui/formato'
import { Volver } from '../../ui/Volver'
import { Campo, clase, Premios, Selector } from './campos'
import { ABIERTOS, AsiLoVen, CuandoYComo, useCamposEvento } from './CamposEvento'
import { Cancelar, Falla } from './piezas'

const LIGA = 'Liga'
const LISTA = '/admin/tienda/eventos'

export function EditarEvento() {
  const id = useIdParam('eventoId')
  return id === undefined ? <ConLigas /> : <Existente id={id} />
}

function Existente({ id }: { id: number }) {
  const lista = useListaEvento(id)
  const premios = usePremiosMiTienda(id)
  if (lista.isPending || premios.isPending) return <Cargando />
  if (lista.isError || premios.isError) return <MensajeError error={lista.error ?? premios.error} />
  return <ConLigas viejo={lista.data} premios={premios.data} />
}

function ConLigas(props: { viejo?: InscripcionesTienda; premios?: Premio[] }) {
  const ligas = useMisLigas()
  if (ligas.isPending) return <Cargando />
  return <Formulario {...props} ligas={ligas.data ?? []} />
}

function Formulario({ viejo, premios = [], ligas }: { viejo?: InscripcionesTienda; premios?: Premio[]; ligas: Liga[] }) {
  const v = viejo?.evento
  useTitulo(v ? 'Editar evento' : 'Crear evento')
  const navegar = useNavigate()
  const guardar = useGuardarEvento()
  const tienda = useSesion()?.tienda?.nombre
  const eventos = useEventosDeMiTienda().data ?? []
  const deLiga = v && ligas.find((l) => l.fechas.some((x) => x.id === v.id))
  const conLugar = ligas.filter((l) => !l.cerrada && !(l.oficial && l.fechas.length >= 8))

  const [tipo, setTipo] = useState(deLiga ? LIGA : v?.formato && ABIERTOS.includes(v.formato) ? v.formato : 'Torneo')
  const [ligaId, setLigaId] = useState(String(conLugar[0]?.id ?? ''))
  const [nombre, setNombre] = useState(v?.nombre ?? '')
  const campos = useCamposEvento({ v, premios, anotados: viejo?.anotados.length ?? 0, tipo, alCrear: { hora: '19:00', cupo: 16, topCut: 0 } })
  const { dia } = campos
  const ocupados = eventos.filter((e) => e.id !== v?.id).flatMap((e) => e.dia ?? [])

  const liga = deLiga ?? conLugar.find((l) => l.id === Number(ligaId))
  const fechaN = `${liga?.nombre}, fecha ${(liga?.fechas.length ?? 0) + 1}`
  const nombreAuto = tipo + (dia ? ` del ${momentoArgentina(`${dia}T12:00:00-03:00`).dia.toLowerCase()}` : '')
  const nombreFinal = tipo === LIGA ? (deLiga ? v!.nombre : fechaN) : nombre.trim() || nombreAuto

  const enviar = (publicado: boolean) => {
    campos.setIntento(true)
    if (campos.conError) return
    guardar.mutate({
      id: v?.id,
      liga: tipo === LIGA && !deLiga ? liga?.id : undefined,
      premios: campos.premios,
      datos: campos.datos(nombreFinal, publicado),
    }, {
      onSuccess: () => void navegar(LISTA, { state: { aviso: v && v.publicado === publicado ? 'Cambios guardados.'
        : publicado ? 'Publicado. Ya se pueden anotar.' : 'Guardado. Los jugadores todavía no lo ven.' } }),
    })
  }

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <header className="flex flex-col gap-3.5"><Volver to={v && !v.publicado ? '../..' : '..'} /><h1 className={TITULO}>{v ? 'Editar evento' : 'Crear evento'}</h1></header>
      <div className="flex flex-wrap items-start gap-x-16 gap-y-8">
        <form noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); enviar(true) }} className="w-full max-w-[560px] flex flex-col gap-5 md:gap-6">
          <Campo etiqueta="Formato">{(id) => (
            <Selector id={id} valor={tipo} cambiar={setTipo} disabled={!!deLiga}>
              <option>Torneo</option>
              {(deLiga || conLugar.length > 0) && <option value={LIGA}>Fecha de liga</option>}
              {ABIERTOS.map((f) => <option key={f}>{f}</option>)}
            </Selector>
          )}</Campo>
          {tipo !== LIGA && (
            <Campo etiqueta="Nombre (opcional)">{(id) => <input id={id} autoComplete="off" maxLength={80} placeholder={nombreAuto} value={nombre} onChange={(e) => setNombre(e.target.value)} className={clase(false)} />}</Campo>
          )}
          {tipo === LIGA && !deLiga && conLugar.length > 1 && (
            <Campo etiqueta="Liga">{(id) => <Selector id={id} valor={ligaId} cambiar={setLigaId}>{conLugar.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</Selector>}</Campo>
          )}
          {tipo === LIGA && (
            <p className="text-[15px] leading-[22px] text-on-surface-variant">{deLiga ? `${v!.nombre}.` : `Va a ser la fecha ${liga!.fechas.length + 1} de la ${liga!.nombre}.`}</p>
          )}
          <CuandoYComo campos={campos} ocupados={ocupados} textoOcupado="Ya tenés un evento ese día." />
          <Premios renglones={campos.renglones} cambiar={campos.setRenglones} error={campos.intento ? campos.errorPr : ''} />
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-6">
            <button type="submit" disabled={guardar.isPending} className={BOTON_PRINCIPAL}>{v?.publicado ? 'Guardar cambios' : v ? 'Guardar y abrir inscripción' : 'Publicar'}</button>
            {!v?.publicado && <button type="button" disabled={guardar.isPending} onClick={() => enviar(false)} className={ENLACE}>Guardar sin publicar</button>}
          </div>
          {campos.intento && campos.conError && <span role="alert" className={ALERTA}>Revisá lo que está marcado en rojo.</span>}
          <Falla error={guardar.error} />
          {v && !deLiga && <Cancelar evento={{ ...v, anotados: viejo.anotados.length + viejo.espera.length }} />}
        </form>
        <AsiLoVen campos={campos} nombre={nombreFinal} donde={tienda} />
      </div>
    </div>
  )
}
