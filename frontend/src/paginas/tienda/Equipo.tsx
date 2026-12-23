// Panel de una tienda → Equipo: quiénes la manejan y con qué rol. Lo ve todo el equipo; el dueño suma, cambia roles y saca.
// Cualquiera puede dejar el equipo. La tienda nunca se queda sin dueño (lo controla el back).

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router'
import { useCambiarRol, useCambiarRolInvitacion, useCancelarInvitacion, useEquipo, useReenviarInvitacion, useSacarDelEquipo } from '../../api/consultas'
import { puede, ROLES } from '../../api/permisos'
import type { EquipoTienda, RolTienda } from '../../api/tipos'
import { useTitulo } from '../../layout/useTitulo'
import { AVISO, BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO, TITULO } from '../../ui/clases'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { ElegirRol } from './ElegirRol'
import { Avatar, Falla } from './piezas'

/** Alguien del equipo o alguien invitado: se ven y se manejan igual. */
interface Persona { id: number; username: string; email: string | null; rol: RolTienda; yo: boolean; espera: boolean }

export function Equipo() {
  useTitulo('Equipo')
  const equipo = useEquipo()
  const alLlegar = (useLocation().state as { aviso?: string } | null)?.aviso
  const [aviso, setAviso] = useState(alLlegar)
  const [abierta, setAbierta] = useState<string | null>(null)
  if (equipo.isPending) return <Cargando />
  if (equipo.isError) return <MensajeError error={equipo.error} reintentar={() => void equipo.refetch()} />
  const { miRol, miembros, invitaciones } = equipo.data
  const arma = puede(miRol, 'EQUIPO')
  const personas: Persona[] = [
    ...miembros.map((m) => ({ ...m, espera: false })),
    ...invitaciones.map((i) => ({ ...i, yo: false, espera: true })),
  ]
  return (
    <div className="max-w-[820px] flex flex-col gap-4.5 md:gap-7">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4.5">
        <h1 className={TITULO}>Equipo</h1>
        {arma && <Link to="sumar" className={BOTON_PRINCIPAL}>Sumar a alguien</Link>}
      </div>
      {aviso && <p role="status" className={AVISO}>{aviso}</p>}
      <ul aria-label="Equipo" className="flex flex-col gap-1">
        {personas.map((p) => {
          const clave = `${p.espera ? 'i' : 'm'}${p.id}`
          return (
            <Fila key={clave} equipo={equipo.data} persona={p} abierta={abierta === clave}
              abrir={() => { setAbierta(abierta === clave ? null : clave); setAviso(undefined) }}
              listo={(texto, cerrar) => { setAviso(texto); if (cerrar) setAbierta(null) }} />
          )
        })}
      </ul>
      {arma && personas.length === 1 && (
        <p className="text-[15px] leading-[22px] text-on-surface-variant">Todavía no sumaste a nadie. Podés sumar a quien cargue los eventos y a quien arbitre.</p>
      )}
    </div>
  )
}

function Fila({ equipo, persona: p, abierta, abrir, listo }: {
  equipo: EquipoTienda; persona: Persona; abierta: boolean; abrir: () => void; listo: (aviso: string, cerrar: boolean) => void
}) {
  const nombre = ROLES[p.rol].nombre
  const datos = (
    <>
      <Avatar nombre={p.username} apagado={p.espera} />
      <span className="flex-1 min-w-0">
        <strong className="block text-base leading-[22px] font-semibold truncate">{p.username}{p.yo && ' (vos)'}</strong>
        <span className={`block text-sm leading-5 ${p.espera ? 'text-primary-fixed' : 'text-on-surface-variant'}`}>{nombre}{p.espera && ', falta que acepte la invitación'}</span>
      </span>
    </>
  )
  const CLASE = 'w-full flex items-center gap-3.5 px-4 py-3.5 text-left'
  // al que no arma el equipo solo se le abre la suya, para dejarlo
  if (!puede(equipo.miRol, 'EQUIPO') && !p.yo) return <li className={`${CLASE} bg-surface-container-low`}>{datos}</li>
  return (
    <li className="bg-surface-container-low">
      <button type="button" aria-expanded={abierta} onClick={abrir} className={`${CLASE} hover:bg-surface-container-high`}>
        {datos}<Icono nombre="expand_more" className={`text-outline ${abierta ? 'rotate-180' : ''}`} />
      </button>
      {abierta && <Manejar equipo={equipo} persona={p} listo={listo} />}
    </li>
  )
}

function Manejar({ equipo, persona: p, listo }: { equipo: EquipoTienda; persona: Persona; listo: (aviso: string, cerrar: boolean) => void }) {
  const qc = useQueryClient()
  const cambiarRol = useCambiarRol()
  const cambiarRolInvitacion = useCambiarRolInvitacion()
  const sacar = useSacarDelEquipo()
  const cancelar = useCancelarInvitacion()
  const reenviar = useReenviarInvitacion()
  const [rolNuevo, setRolNuevo] = useState<RolTienda | null>(null)
  const [seVa, setSeVa] = useState(false)
  const arma = puede(equipo.miRol, 'EQUIPO')
  const unicoDueno = !p.espera && p.rol === 'DUENO' && equipo.miembros.filter((m) => m.rol === 'DUENO').length === 1
  const ocupado = [cambiarRol, cambiarRolInvitacion, sacar, cancelar, reenviar].some((m) => m.isPending)
  const error = [cambiarRol, cambiarRolInvitacion, sacar, cancelar, reenviar].find((m) => m.error)?.error

  const guardarRol = (rol: RolTienda) => (p.espera ? cambiarRolInvitacion : cambiarRol).mutate({ id: p.id, rol }, {
    onSuccess: () => {
      setRolNuevo(null)
      if (p.yo) void qc.invalidateQueries({ queryKey: ['sesion'] })
      listo(`Listo. ${p.yo ? 'Ahora tenés' : `${p.username} ahora tiene`} el rol de ${ROLES[rol].nombre.toLowerCase()}.`, false)
    },
  })
  const elegirRol = (rol: RolTienda) => {
    setSeVa(false)
    if (rol === p.rol) setRolNuevo(null)
    else if (rol === 'DUENO' || p.yo) setRolNuevo(rol) // estos se preguntan antes
    else guardarRol(rol)
  }
  const sacarlo = () => (p.espera ? cancelar : sacar).mutate(p.id, {
    onSuccess: () => {
      // si se fue, sus modos cambiaron: se traen de nuevo y la app lo lleva a otro
      if (p.yo) void qc.invalidateQueries({ queryKey: ['sesion'] })
      listo(p.espera ? `Cancelaste la invitación de ${p.username}.` : p.yo ? 'Dejaste el equipo.' : `Sacaste a ${p.username} del equipo.`, true)
    },
  })
  const textoSacar = p.espera ? 'Cancelar invitación' : p.yo ? 'Dejar el equipo' : 'Sacar del equipo'

  return (
    <div className="flex flex-col gap-4 px-4 pt-2 pb-4 md:max-w-[520px]">
      {p.email && <span className="text-[15px] leading-5 text-on-surface-variant break-words">{p.email}</span>}
      {unicoDueno ? (
        <p className="text-[15px] leading-[22px] text-on-surface-variant">
          {p.yo ? 'Sos la única persona con todos los permisos. Para irte o cambiar tu rol, primero tiene que haber otra con rol de dueño.' : 'Es la única persona con rol de dueño.'}
        </p>
      ) : (
        <>
          {arma && <ElegirRol valor={rolNuevo ?? p.rol} cambiar={elegirRol} disabled={ocupado}>{ROLES[rolNuevo ?? p.rol].ayuda}</ElegirRol>}
          {rolNuevo ? (
            <Pregunta texto={p.yo ? 'Si cambiás tu rol, no vas a poder manejar el equipo. Para volver te lo tiene que dar otra persona con rol de dueño.'
              : `${p.username} va a poder hacer todo lo mismo que vos, también sacarte del equipo.`}
              si="Cambiar el rol" ocupado={ocupado} hacer={() => guardarRol(rolNuevo)} cancelar={() => setRolNuevo(null)} />
          ) : seVa ? (
            <Pregunta peligro si={textoSacar} ocupado={ocupado} hacer={sacarlo} cancelar={() => setSeVa(false)}
              texto={p.espera ? `El link que le mandamos a ${p.username} deja de servir.`
                : p.yo ? `No vas a poder entrar más a ${equipo.tienda} en modo ${equipo.miRol === 'JUEZ' ? 'juez' : 'tienda'}. Tu cuenta de jugador sigue igual.`
                  : `${p.username} deja de poder manejar la tienda. Lo que cargó queda como está y su cuenta de jugador sigue igual.`} />
          ) : (
            <div className="flex flex-wrap gap-2">
              {p.espera && (
                <button type="button" disabled={ocupado} className={BOTON_SECUNDARIO}
                  onClick={() => reenviar.mutate(p.id, { onSuccess: () => listo(`Le mandamos otra vez el mail a ${p.email}.`, false) })}>Mandar de nuevo</button>
              )}
              <button type="button" onClick={() => setSeVa(true)} className={BOTON_PELIGRO}>{textoSacar}</button>
            </div>
          )}
        </>
      )}
      <Falla error={error} />
    </div>
  )
}

function Pregunta({ texto, si, peligro = false, ocupado, hacer, cancelar }: { texto: string; si: string; peligro?: boolean; ocupado: boolean; hacer: () => void; cancelar: () => void }) {
  return (
    <div role="group" aria-label="Confirmar" className="flex flex-col gap-3">
      <p className="text-[15px] leading-[22px]">{texto}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado} onClick={hacer} className={peligro ? BOTON_PELIGRO : BOTON_PRINCIPAL}>{si}</button>
        <button type="button" onClick={cancelar} className={BOTON_SECUNDARIO}>Cancelar</button>
      </div>
    </div>
  )
}
