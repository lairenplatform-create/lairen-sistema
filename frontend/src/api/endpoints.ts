// Un función por endpoint del back (ver la tabla "API propia" del README).

import { consulta, pedir } from './cliente'
import type {
  CaraACara, JugadorUnido, Fecha, FechaAdmin, FechaDetalle, FiltrosFechas, FiltrosPartidos, JugadorAdmin,
  JugadorBusqueda, LoginRespuesta, PartidoJugador, Perfil, Semana, Tabla, Tienda,
  Cuenta, EstadisticasTienda, RespuestaGoogle, AgregarJugador, DatosFecha, Inscriptos, InscripcionesTienda,
  MiInscripcion, MiMesa, SemanaTienda, Rondas, Vivo, NuevaCuenta, NuevaInvitacion, Premio, SesionRespuesta, UsuarioPanel,
  EquipoTienda, InvitacionEquipo, MiembroEquipo, RolTienda, DatosTiendaNueva, PedidoTienda, TiendaDetalle, DatosPagina,
} from './tipos'

type Senal = { signal?: AbortSignal }

export const api = {
  // ------------------------------------------------------------ públicos
  tiendas: ({ signal }: Senal = {}) => pedir<Tienda[]>('/api/tiendas', { signal }),
  tablaGeneral: ({ signal }: Senal = {}) => pedir<Tabla>('/api/tablas/general', { signal }),
  tablaTienda: (tiendaId: number, { signal }: Senal = {}) =>
    pedir<Tabla>(`/api/tablas/tiendas/${tiendaId}`, { signal }),
  fechas: (filtros: FiltrosFechas = {}, { signal }: Senal = {}) =>
    pedir<Fecha[]>(`/api/fechas${consulta(filtros)}`, { signal }),
  fecha: (id: number, { signal }: Senal = {}) => pedir<FechaDetalle>(`/api/fechas/${id}`, { signal }),
  inscriptos: (id: number, { signal }: Senal = {}) => pedir<Inscriptos>(`/api/fechas/${id}/inscriptos`, { signal }),
  buscarJugadores: (texto: string, { signal }: Senal = {}) =>
    pedir<JugadorBusqueda[]>(`/api/jugadores${consulta({ buscar: texto.trim() })}`, { signal }),
  perfil: (id: number, { signal }: Senal = {}) => pedir<Perfil>(`/api/jugadores/${id}`, { signal }),
  partidos: (id: number, filtros: FiltrosPartidos = {}, { signal }: Senal = {}) =>
    pedir<PartidoJugador[]>(`/api/jugadores/${id}/partidos${consulta(filtros)}`, { signal }),
  caraACara: (id: number, rivalId: number, { signal }: Senal = {}) =>
    pedir<CaraACara>(`/api/jugadores/${id}/vs/${rivalId}`, { signal }),

  // --------------------------------------------------------------- admin
  login: (username: string, password: string) =>
    pedir<LoginRespuesta>('/api/auth/login', { metodo: 'POST', cuerpo: { username, password } }),
  /** Anula el token en el back: aunque alguien lo hubiera copiado, deja de servir. */
  logout: () => pedir<void>('/api/auth/logout', { metodo: 'POST', admin: true }),
  /** Los modos de ahora, sin volver a entrar. */
  sesion: ({ signal }: Senal = {}) => pedir<SesionRespuesta>('/api/auth/sesion', { admin: true, signal }),

  /** Con el token del botón de Google. */
  entrarConGoogle: (credencial: string) =>
    pedir<RespuestaGoogle>('/api/auth/google', { metodo: 'POST', cuerpo: { credencial } }),
  /** Primera vez con Google: crea la cuenta con nombre y usuario. */
  completarGoogle: (permiso: string, nombre: string, username: string) =>
    pedir<LoginRespuesta>('/api/auth/google/completar', { metodo: 'POST', cuerpo: { permiso, nombre, username } }),

  // cuenta de jugador
  /** Crea la cuenta sin confirmar; devuelve a qué email se mandó el link. */
  registrar: (nueva: NuevaCuenta) =>
    pedir<{ email: string }>('/api/cuenta/registro', { metodo: 'POST', cuerpo: nueva }),
  /** Con el código del link del mail: confirma y deja logueado. */
  confirmarCuenta: (codigo: string) =>
    pedir<LoginRespuesta>('/api/cuenta/confirmar', { metodo: 'POST', cuerpo: { codigo } }),
  reenviarConfirmacion: (email: string) =>
    pedir<void>('/api/cuenta/reenviar-confirmacion', { metodo: 'POST', cuerpo: { email } }),
  olvideClave: (email: string) => pedir<void>('/api/cuenta/olvide-clave', { metodo: 'POST', cuerpo: { email } }),
  /** Con el código del link del mail: cambia la contraseña y deja logueado. */
  nuevaClave: (codigo: string, password: string) =>
    pedir<LoginRespuesta>('/api/cuenta/nueva-clave', { metodo: 'POST', cuerpo: { codigo, password } }),
  miCuenta: ({ signal }: Senal = {}) => pedir<Cuenta>('/api/cuenta', { admin: true, signal }),
  /** Cierra las otras sesiones y devuelve una nueva. */
  cambiarMiClave: (actual: string, nueva: string) =>
    pedir<LoginRespuesta>('/api/cuenta/clave', { metodo: 'POST', cuerpo: { actual, nueva }, admin: true }),
  crearSemana: (numero: number) =>
    pedir<Semana>('/api/admin/semanas', { metodo: 'POST', cuerpo: { numero }, admin: true }),
  borrarSemana: (numero: number) =>
    pedir<void>(`/api/admin/semanas/${numero}`, { metodo: 'DELETE', admin: true }),
  marcarNoJugada: (semana: number, tiendaId: number) =>
    pedir<FechaAdmin>(`/api/admin/semanas/${semana}/no-jugada`, { metodo: 'POST', cuerpo: { tiendaId }, admin: true }),
  borrarFecha: (id: number) => pedir<void>(`/api/admin/fechas/${id}`, { metodo: 'DELETE', admin: true }),
  guardarPremios: (id: number, premios: Premio[]) =>
    pedir<Premio[]>(`/api/admin/fechas/${id}/premios`, { metodo: 'POST', cuerpo: { premios }, admin: true }),
  unirJugadores: (origenId: number, destinoId: number) =>
    pedir<JugadorAdmin>('/api/admin/jugadores/merge', { metodo: 'POST', cuerpo: { origenId, destinoId }, admin: true }),
  jugadoresUnidos: ({ signal }: Senal = {}) =>
    pedir<JugadorUnido[]>('/api/admin/jugadores/unidos', { admin: true, signal }),
  separarJugador: (id: number) =>
    pedir<JugadorAdmin>(`/api/admin/jugadores/${id}/separar`, { metodo: 'POST', admin: true }),
  usuarios: ({ signal }: Senal = {}) => pedir<UsuarioPanel[]>('/api/admin/usuarios', { admin: true, signal }),
  invitaciones: ({ signal }: Senal = {}) => pedir<InvitacionEquipo[]>('/api/admin/invitaciones', { admin: true, signal }),
  invitarComoAdmin: (tiendaId: number, invitacion: NuevaInvitacion) =>
    pedir<InvitacionEquipo>(`/api/admin/tiendas/${tiendaId}/invitaciones`, { metodo: 'POST', cuerpo: invitacion, admin: true }),
  cancelarInvitacionComoAdmin: (id: number) => pedir<void>(`/api/admin/invitaciones/${id}`, { metodo: 'DELETE', admin: true }),
  cambiarClave: (id: number, password: string) =>
    pedir<UsuarioPanel>(`/api/admin/usuarios/${id}/clave`, { metodo: 'POST', cuerpo: { password }, admin: true }),
  activarUsuario: (id: number) =>
    pedir<UsuarioPanel>(`/api/admin/usuarios/${id}/activar`, { metodo: 'POST', admin: true }),
  desactivarUsuario: (id: number) =>
    pedir<UsuarioPanel>(`/api/admin/usuarios/${id}/desactivar`, { metodo: 'POST', admin: true }),
  borrarUsuario: (id: number) => pedir<void>(`/api/admin/usuarios/${id}`, { metodo: 'DELETE', admin: true }),
  /** null: arbitra la propia tienda. */

  // ------------------------------------------------- panel de una tienda
  // equipo de la tienda (B2)
  equipo: ({ signal }: Senal = {}) => pedir<EquipoTienda>('/api/tienda/equipo', { admin: true, signal }),
  invitar: (invitacion: NuevaInvitacion) =>
    pedir<InvitacionEquipo>('/api/tienda/equipo/invitaciones', { metodo: 'POST', cuerpo: invitacion, admin: true }),
  cancelarInvitacion: (id: number) => pedir<void>(`/api/tienda/equipo/invitaciones/${id}`, { metodo: 'DELETE', admin: true }),
  cambiarRol: (id: number, rol: RolTienda) =>
    pedir<MiembroEquipo>(`/api/tienda/equipo/${id}/rol`, { metodo: 'PUT', cuerpo: { rol }, admin: true }),
  sacarDelEquipo: (id: number) => pedir<void>(`/api/tienda/equipo/${id}`, { metodo: 'DELETE', admin: true }),
  misInvitaciones: ({ signal }: Senal = {}) => pedir<InvitacionEquipo[]>('/api/cuenta/invitaciones', { admin: true, signal }),
  aceptarInvitacion: (id: number) =>
    pedir<SesionRespuesta>(`/api/cuenta/invitaciones/${id}/aceptar`, { metodo: 'POST', admin: true }),
  rechazarInvitacion: (id: number) => pedir<void>(`/api/cuenta/invitaciones/${id}`, { metodo: 'DELETE', admin: true }),

  // tiendas que se registran solas (B3)
  /** Su pedido de tienda, o undefined si nunca pidió (204). */
  miPedidoTienda: ({ signal }: Senal = {}) => pedir<PedidoTienda | undefined>('/api/cuenta/tienda', { admin: true, signal }),
  pedirTienda: (datos: DatosTiendaNueva) =>
    pedir<PedidoTienda>('/api/cuenta/tienda', { metodo: 'POST', cuerpo: datos, admin: true }),
  corregirPedidoTienda: (datos: DatosTiendaNueva) =>
    pedir<PedidoTienda>('/api/cuenta/tienda', { metodo: 'PUT', cuerpo: datos, admin: true }),
  cancelarPedidoTienda: () => pedir<void>('/api/cuenta/tienda', { metodo: 'DELETE', admin: true }),
  pedidosTienda: ({ signal }: Senal = {}) => pedir<PedidoTienda[]>('/api/admin/pedidos-tienda', { admin: true, signal }),
  aprobarPedidoTienda: (id: number) =>
    pedir<PedidoTienda>(`/api/admin/pedidos-tienda/${id}/aprobar`, { metodo: 'POST', admin: true }),
  rechazarPedidoTienda: (id: number, motivo: string) =>
    pedir<PedidoTienda>(`/api/admin/pedidos-tienda/${id}/rechazar`, { metodo: 'POST', cuerpo: { motivo }, admin: true }),
  pausarTienda: (id: number, pausar: boolean) =>
    pedir<TiendaDetalle>(`/api/admin/tiendas/${id}/${pausar ? 'pausar' : 'reactivar'}`, { metodo: 'POST', admin: true }),
  tiendasActivas: ({ signal }: Senal = {}) => pedir<TiendaDetalle[]>('/api/tiendas/todas', { signal }),
  tienda: (id: number, { signal }: Senal = {}) => pedir<TiendaDetalle>(`/api/tiendas/${id}`, { signal }),
  miPagina: ({ signal }: Senal = {}) => pedir<TiendaDetalle>('/api/tienda/pagina', { admin: true, signal }),
  guardarPagina: (datos: DatosPagina) => pedir<TiendaDetalle>('/api/tienda/pagina', { metodo: 'PUT', cuerpo: datos, admin: true }),
  subirLogo: (id: number, logo: File) => {
    const cuerpo = new FormData()
    cuerpo.append('logo', logo)
    return pedir<TiendaDetalle>(`/api/admin/tiendas/${id}/logo`, { metodo: 'POST', cuerpo, admin: true })
  },
  todasLasTiendas: ({ signal }: Senal = {}) => pedir<TiendaDetalle[]>('/api/admin/tiendas', { admin: true, signal }),
  fechasDeMiTienda: ({ signal }: Senal = {}) => pedir<FechaAdmin[]>('/api/tienda/fechas', { admin: true, signal }),
  borrarFechaMiTienda: (id: number) => pedir<void>(`/api/tienda/fechas/${id}`, { metodo: 'DELETE', admin: true }),
  semanasMiTienda: ({ signal }: Senal = {}) => pedir<SemanaTienda[]>('/api/tienda/semanas', { admin: true, signal }),
  crearFechaMiTienda: (semana: number, datos: DatosFecha) =>
    pedir<FechaAdmin>('/api/tienda/fechas', { metodo: 'POST', cuerpo: { semana, ...datos }, admin: true }),
  editarFechaMiTienda: (id: number, datos: DatosFecha) =>
    pedir<FechaAdmin>(`/api/tienda/fechas/${id}`, { metodo: 'PATCH', cuerpo: datos, admin: true }),
  empezarFecha: (id: number) => pedir<FechaAdmin>(`/api/tienda/fechas/${id}/empezar`, { metodo: 'POST', admin: true }),
  listaFecha: (id: number, { signal }: Senal = {}) =>
    pedir<InscripcionesTienda>(`/api/tienda/fechas/${id}/inscripciones`, { admin: true, signal }),
  agregarALista: (id: number, quien: AgregarJugador) =>
    pedir<InscripcionesTienda>(`/api/tienda/fechas/${id}/inscripciones`, { metodo: 'POST', cuerpo: quien, admin: true }),
  sacarDeLista: (id: number, inscripcionId: number) =>
    pedir<InscripcionesTienda>(`/api/tienda/fechas/${id}/inscripciones/${inscripcionId}`, { metodo: 'DELETE', admin: true }),
  marcarPresente: (id: number, inscripcionId: number, presente: boolean) =>
    pedir<InscripcionesTienda>(`/api/tienda/fechas/${id}/inscripciones/${inscripcionId}/presente`,
      { metodo: 'PUT', cuerpo: { presente }, admin: true }),
  todosPresentes: (id: number) =>
    pedir<InscripcionesTienda>(`/api/tienda/fechas/${id}/presentes`, { metodo: 'POST', admin: true }),

  rondas: (id: number, { signal }: Senal = {}) => pedir<Rondas>(`/api/tienda/fechas/${id}/rondas`, { admin: true, signal }),
  generarRonda: (id: number) => pedir<Rondas>(`/api/tienda/fechas/${id}/rondas/generar`, { metodo: 'POST', admin: true }),
  intercambiar: (id: number, jugadorA: number, jugadorB: number) =>
    pedir<Rondas>(`/api/tienda/fechas/${id}/rondas/borrador/intercambio`, { metodo: 'POST', cuerpo: { jugadorA, jugadorB }, admin: true }),
  descartarBorrador: (id: number) => pedir<Rondas>(`/api/tienda/fechas/${id}/rondas/borrador`, { metodo: 'DELETE', admin: true }),
  publicarRonda: (id: number) => pedir<Rondas>(`/api/tienda/fechas/${id}/rondas/publicar`, { metodo: 'POST', admin: true }),
  cantidadRondas: (id: number, rondas: number) =>
    pedir<Rondas>(`/api/tienda/fechas/${id}/rondas/cantidad`, { metodo: 'PUT', cuerpo: { rondas }, admin: true }),
  drop: (id: number, inscripcionId: number, drop: boolean) =>
    pedir<Rondas>(`/api/tienda/fechas/${id}/inscripciones/${inscripcionId}/drop`, { metodo: 'PUT', cuerpo: { drop }, admin: true }),
  terminarFecha: (id: number) => pedir<Rondas>(`/api/tienda/fechas/${id}/terminar`, { metodo: 'POST', admin: true }),
  largarReloj: (id: number) => pedir<Rondas>(`/api/tienda/fechas/${id}/rondas/reloj`, { metodo: 'POST', admin: true }),
  resultadoJuez: (id: number, partidoId: number, gamesA: number, gamesB: number) =>
    pedir<Rondas>(`/api/tienda/fechas/${id}/partidos/${partidoId}/resultado`, { metodo: 'PUT', cuerpo: { gamesA, gamesB }, admin: true }),
  borrarResultado: (id: number, partidoId: number) =>
    pedir<Rondas>(`/api/tienda/fechas/${id}/partidos/${partidoId}/resultado`, { metodo: 'DELETE', admin: true }),

  // ---- mi mesa (S7)
  /** undefined (204) si no estoy jugando ninguna fecha. */
  miMesa: ({ signal }: Senal = {}) => pedir<MiMesa | undefined>('/api/cuenta/mesa', { admin: true, signal }),
  vidas: (jugadorId: number, cambio: number) =>
    pedir<MiMesa>('/api/cuenta/mesa/vidas', { metodo: 'POST', cuerpo: { jugadorId, cambio }, admin: true }),
  games: (jugadorId: number, cambio: number) =>
    pedir<MiMesa>('/api/cuenta/mesa/games', { metodo: 'POST', cuerpo: { jugadorId, cambio }, admin: true }),
  turno: (cambio: number) => pedir<MiMesa>('/api/cuenta/mesa/turno', { metodo: 'POST', cuerpo: { cambio }, admin: true }),
  reportar: (gamesMios: number, gamesRival: number) =>
    pedir<MiMesa>('/api/cuenta/mesa/reporte', { metodo: 'POST', cuerpo: { gamesMios, gamesRival }, admin: true }),
  dejarTorneo: () => pedir<MiMesa>('/api/cuenta/mesa/drop', { metodo: 'POST', admin: true }),
  vivo: (id: number, { signal }: Senal = {}) => pedir<Vivo>(`/api/fechas/${id}/vivo`, { signal }),

  // inscripción del jugador
  anotarme: (id: number) => pedir<MiInscripcion>(`/api/fechas/${id}/inscripcion`, { metodo: 'POST', admin: true }),
  bajarme: (id: number) => pedir<void>(`/api/fechas/${id}/inscripcion`, { metodo: 'DELETE', admin: true }),
  misInscripciones: ({ signal }: Senal = {}) =>
    pedir<MiInscripcion[]>('/api/cuenta/inscripciones', { admin: true, signal }),
  guardarPremiosMiTienda: (id: number, premios: Premio[]) =>
    pedir<Premio[]>(`/api/tienda/fechas/${id}/premios`, { metodo: 'POST', cuerpo: { premios }, admin: true }),
  noJugadaMiTienda: (semana: number) =>
    pedir<FechaAdmin>(`/api/tienda/semanas/${semana}/no-jugada`, { metodo: 'POST', admin: true }),
  estadisticasMiTienda: ({ signal }: Senal = {}) =>
    pedir<EstadisticasTienda>('/api/tienda/estadisticas', { admin: true, signal }),
}
