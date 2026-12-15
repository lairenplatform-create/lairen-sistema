// Panel de una tienda → Equipo (B2): quiénes manejan la tienda y con qué rol. Lo ve todo el equipo; el dueño
// invita gente (por mail o usuario: la persona acepta desde su cuenta), cambia roles y saca a alguien.
// Cualquiera puede dejar el equipo. La tienda nunca se queda sin dueño (lo controla el back).

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useCambiarRol, useCancelarInvitacion, useEquipo, useInvitar, useSacarDelEquipo } from '../../api/consultas'
import { LISTA_ROLES, puede, ROLES } from '../../api/permisos'
import type { EquipoTienda, InvitacionEquipo, MiembroEquipo, RolTienda } from '../../api/tipos'
import { useSesion, useTiendaEnTorneo } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { claseCampo } from './estilos'
import { FormInvitar, ListaInvitaciones, TextoInvitada } from './Invitaciones'
import { AvisoResultado, CabeceraAdmin, Confirmar, Tarjeta, type Resultado } from './piezas'

type Avisar = (r: Resultado) => void

export function TiendaEquipo() {
  const tienda = useSesion()?.tienda
  useTitulo(`${tienda?.nombre ?? 'Tienda'} · Equipo`)
  const equipo = useEquipo()
  const [resultado, setResultado] = useState<Resultado>(null)
  const armaElEquipo = puede(equipo.data?.miRol, 'EQUIPO')
  const enTorneo = useTiendaEnTorneo()

  return (
    <div className="flex flex-col gap-space-lg max-w-6xl">
      <CabeceraAdmin titulo={`Equipo de ${tienda?.nombre ?? 'la tienda'}`}
        descripcion={armaElEquipo
          ? 'Quiénes manejan tu tienda. Invitá a alguien con su mail o su usuario: le llega un mail y acepta desde su cuenta.'
          : 'Quiénes manejan la tienda. El equipo lo arma el dueño.'} />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {!enTorneo && (
        <p className="flex items-start gap-2 border-l-[3px] border-secondary bg-surface-container-lowest px-space-sm py-2 font-body-md text-body-md text-on-surface-variant">
          <Icono nombre="info" className="text-secondary text-[20px]" />
          {tienda?.nombre ?? 'Tu tienda'} no juega el torneo Entretienda. Por ahora armás tu equipo; tus propios torneos y ligas llegan más adelante.
        </p>
      )}
      {equipo.isPending ? (
        <Cargando />
      ) : equipo.isError || !equipo.data ? (
        <MensajeError error={equipo.error} reintentar={() => void equipo.refetch()} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-space-lg items-start">
          {armaElEquipo && <div className="lg:col-span-2"><Invitar avisar={setResultado} /></div>}
          <div className={armaElEquipo ? 'lg:col-span-3' : 'lg:col-span-5'}>
            <Miembros equipo={equipo.data} avisar={setResultado} />
          </div>
        </div>
      )}
    </div>
  )
}

function Invitar({ avisar }: { avisar: Avisar }) {
  const invitar = useInvitar()
  return (
    <FormInvitar enviando={invitar.isPending} enviar={({ usuario, rol }, limpiar) => {
      avisar(null)
      invitar.mutate({ usuario, rol }, {
        onSuccess: (i) => { limpiar(); avisar({ tipo: 'ok', texto: <TextoInvitada i={i} /> }) },
        onError: (error) => avisar({ tipo: 'error', error }),
      })
    }} />
  )
}

function Miembros({ equipo, avisar }: { equipo: EquipoTienda; avisar: Avisar }) {
  const qc = useQueryClient()
  const cambiarRol = useCambiarRol()
  const sacar = useSacarDelEquipo()
  const cancelar = useCancelarInvitacion()
  const [aSacar, setASacar] = useState<MiembroEquipo | null>(null)
  const armaElEquipo = puede(equipo.miRol, 'EQUIPO')
  const quien = (m: { nombre: string | null; username: string }) => m.nombre ?? m.username

  const listo = (texto: React.ReactNode) => ({
    onSuccess: () => avisar({ tipo: 'ok', texto }),
    onError: (error: Error) => avisar({ tipo: 'error', error }),
  })
  const elegirRol = (m: MiembroEquipo, rol: RolTienda) => {
    avisar(null)
    cambiarRol.mutate({ id: m.id, rol }, listo(<><strong>{quien(m)}</strong> ahora es {ROLES[rol].nombre.toLowerCase()}.</>))
  }
  const confirmarSacar = () => {
    const m = aSacar!
    sacar.mutate(m.id, {
      onSuccess: () => {
        setASacar(null)
        // si se fue él, sus modos cambiaron: se traen de nuevo y la app lo lleva a otro modo
        if (m.yo) void qc.invalidateQueries({ queryKey: ['sesion'] })
        else avisar({ tipo: 'ok', texto: <><strong>{quien(m)}</strong> ya no está en el equipo.</> })
      },
      onError: (error) => { setASacar(null); avisar({ tipo: 'error', error }) },
    })
  }
  const cancelarInvitacion = (i: InvitacionEquipo) => {
    avisar(null)
    cancelar.mutate(i.id, listo(<>Cancelada la invitación de <strong>{quien(i)}</strong>.</>))
  }

  return (
    <Tarjeta titulo="Quiénes están" icono="groups">
      <ul aria-label="Equipo" className="flex flex-col divide-y divide-surface-container">
        {equipo.miembros.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-space-sm py-3">
            <Icono nombre={ROLES[m.rol].icono} className="text-outline" />
            <span className="flex-1 min-w-0 flex flex-col">
              <span className="font-title-md text-title-md text-on-surface truncate">{quien(m)}{m.yo ? ' (vos)' : ''}</span>
              <span className="font-body-sm text-body-sm text-outline">{ROLES[m.rol].nombre} · {m.username}</span>
            </span>
            {armaElEquipo && (
              <span className="w-36 shrink-0">
                <select aria-label={`Rol de ${m.username}`} value={m.rol} disabled={cambiarRol.isPending}
                  onChange={(e) => elegirRol(m, e.target.value as RolTienda)} className={claseCampo('py-1.5')}>
                  {LISTA_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].nombre}</option>)}
                </select>
              </span>
            )}
            {(armaElEquipo || m.yo) && (
              <button type="button" onClick={() => { avisar(null); setASacar(m) }}
                aria-label={m.yo ? 'Dejar el equipo' : `Sacar a ${m.username}`} title={m.yo ? 'Dejar el equipo' : 'Sacar del equipo'}
                className="w-9 h-9 flex items-center justify-center bg-surface-container hover:bg-error-container/50 text-error">
                <Icono nombre={m.yo ? 'logout' : 'person_remove'} className="text-[18px]" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-space-md">
        <ListaInvitaciones invitaciones={equipo.invitaciones} cancelar={armaElEquipo ? cancelarInvitacion : undefined} />
      </div>

      {aSacar && (
        <Confirmar titulo={aSacar.yo ? '¿Dejar el equipo?' : '¿Sacarlo del equipo?'}
          textoConfirmar={aSacar.yo ? 'Dejar el equipo' : 'Sacar del equipo'} peligro ocupado={sacar.isPending}
          confirmar={confirmarSacar} cancelar={() => setASacar(null)}>
          <p>{aSacar.yo
            ? <>Dejás de poder manejar <strong className="text-on-surface">{equipo.tienda}</strong> en el momento. Para volver, te tienen que invitar de nuevo.</>
            : <><strong className="text-on-surface">{quien(aSacar)}</strong> deja de poder manejar la tienda en el momento. Su cuenta sigue: solo sale del equipo.</>}
          </p>
        </Confirmar>
      )}
    </Tarjeta>
  )
}
