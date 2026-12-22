// Panel de una tienda → Equipo (B2): quiénes manejan la tienda y con qué rol. Lo ve todo el equipo; el dueño
// invita gente (por mail o usuario: la persona acepta desde su cuenta), cambia roles y saca a alguien.
// Cualquiera puede dejar el equipo. La tienda nunca se queda sin dueño (lo controla el back).

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useCambiarRol, useCancelarInvitacion, useEquipo, useInvitar, useSacarDelEquipo } from '../../api/consultas'
import { LISTA_ROLES, puede, ROLES } from '../../api/permisos'
import type { EquipoTienda, InvitacionEquipo, MiembroEquipo, RolTienda } from '../../api/tipos'
import { useSesion } from '../../api/useSesion'
import { useTitulo } from '../../layout/useTitulo'
import { Cargando, MensajeError } from '../../ui/Estados'
import { Icono } from '../../ui/Icono'
import { claseCampo } from './estilos'
import { Avatar, FormInvitar, ListaInvitaciones, TextoInvitada } from './Invitaciones'
import { AvisoResultado, CabeceraAdmin, Confirmar, type Resultado } from './piezas'

type Avisar = (r: Resultado) => void

export function TiendaEquipo() {
  const tienda = useSesion()?.tienda
  useTitulo(`${tienda?.nombre ?? 'Tienda'} · Equipo`)
  const equipo = useEquipo()
  const [resultado, setResultado] = useState<Resultado>(null)
  const armaElEquipo = puede(equipo.data?.miRol, 'EQUIPO')

  return (
    <div className="flex flex-col gap-space-lg ">
      <CabeceraAdmin titulo="Equipo"
        descripcion={armaElEquipo
          ? 'Quiénes manejan tu tienda. Al que invites le llega un mail y acepta desde su cuenta.'
          : 'Quiénes manejan la tienda. El equipo lo arma el dueño.'} />
      <AvisoResultado resultado={resultado} cerrar={() => setResultado(null)} />
      {equipo.isPending ? (
        <Cargando />
      ) : equipo.isError || !equipo.data ? (
        <MensajeError error={equipo.error} reintentar={() => void equipo.refetch()} />
      ) : (
        <div className={`grid grid-cols-1 gap-space-lg items-start ${armaElEquipo ? 'lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10' : ''}`}>
          <Miembros equipo={equipo.data} avisar={setResultado} />
          {armaElEquipo && <Invitar avisar={setResultado} />}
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
    <section aria-label="Quiénes están" className="min-w-0 flex flex-col gap-space-lg">
      <ul aria-label="Equipo" className="flex flex-col gap-1">
        {equipo.miembros.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3 bg-surface-container-low">
            <Avatar nombre={quien(m)} />
            <span className="flex-1 min-w-32 flex flex-col">
              <span className="text-[15px] font-semibold text-on-surface truncate">{quien(m)}{m.yo ? ' (vos)' : ''}</span>
              <span className="font-body-sm text-body-sm text-on-surface-variant">{ROLES[m.rol].nombre} · {m.username}</span>
            </span>
            {armaElEquipo && (
              <span className="w-36 shrink-0">
                <select aria-label={`Rol de ${m.username}`} value={m.rol} disabled={cambiarRol.isPending}
                  onChange={(e) => elegirRol(m, e.target.value as RolTienda)} className={claseCampo()}>
                  {LISTA_ROLES.map((r) => <option key={r} value={r}>{ROLES[r].nombre}</option>)}
                </select>
              </span>
            )}
            {(armaElEquipo || m.yo) && (
              <button type="button" onClick={() => { avisar(null); setASacar(m) }}
                aria-label={m.yo ? 'Dejar el equipo' : `Sacar a ${m.username}`} title={m.yo ? 'Dejar el equipo' : 'Sacar del equipo'}
                className="w-11 h-11 grid place-items-center text-error hover:bg-error-container/40">
                <Icono nombre={m.yo ? 'logout' : 'person_remove'} className="text-[18px]" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <ListaInvitaciones invitaciones={equipo.invitaciones} cancelar={armaElEquipo ? cancelarInvitacion : undefined} />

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
    </section>
  )
}
