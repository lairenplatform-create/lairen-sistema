// Un función por endpoint del back (ver la tabla "API propia" del README).

import { consulta, pedir } from './cliente'
import type {
  CaraACara, Ronda, Clasificado, DestinoPase, Temporada, PasesEvento, Repechaje, LigaPedida, MiembroDeTienda, CuentaJugador, CuentaJugadorDetalle, HistorialPedido, Evento, EventoAdmin, EventoDetalle, EventoDeTienda, FiltrosEventos, FiltrosPartidos, ResumenTabla, JugadorAdmin,
  JugadorBusqueda, LoginRespuesta, PartidoJugador, Perfil, Tabla, Tienda, Entretienda,
  Cuenta, HistorialSinCuenta, MisDatos, Privacidad, EstadisticasTienda, RespuestaGoogle, AgregarJugador, DatosDelAdmin, EventoDelAdmin, DatosEvento, Inscriptos, InscripcionesTienda,
  MiInscripcion, MiMesa, Rondas, Vivo, NuevaCuenta, NuevaInvitacion, Premio, PremioJuez, PremioTienda, SesionRespuesta, TipoSancion,
  EquipoTienda, InvitacionEquipo, JuezEvento, Liga, TablaLiga, DatosLiga, LigaDeTienda, FinalLiga, MiembroEquipo, RolTienda, DatosTiendaNueva, PedidoTienda, TiendaDetalle, DatosPagina,
} from './tipos'

type Senal = { signal?: AbortSignal }

export const api = {
  // ------------------------------------------------------------ públicos
  tiendas: ({ signal }: Senal = {}) => pedir<Tienda[]>('/api/tiendas/todas', { signal }),
  tablaGeneral: (resumen: ResumenTabla = {}, { signal }: Senal = {}) => pedir<Tabla>(`/api/tablas/general${consulta(resumen)}`, { signal }),
  entretiendas: ({ signal }: Senal = {}) => pedir<Entretienda[]>('/api/entretiendas', { signal }),
  tablaEntretienda: (id: number, { signal }: Senal = {}) => pedir<Tabla>(`/api/entretiendas/${id}/tabla`, { signal }),
  eventos: (filtros: FiltrosEventos = {}, { signal }: Senal = {}) =>
    pedir<Evento[]>(`/api/eventos${consulta(filtros)}`, { signal }),
  evento: (id: number, { signal }: Senal = {}) => pedir<EventoDetalle>(`/api/eventos/${id}`, { signal }),
  rondasDeEvento: (id: number, filtro: { ronda: number } | { jugador: number }, { signal }: Senal = {}) =>
    pedir<Ronda[]>(`/api/eventos/${id}/rondas${consulta(filtro)}`, { signal }),
  inscriptos: (id: number, { signal }: Senal = {}) => pedir<Inscriptos>(`/api/eventos/${id}/inscriptos`, { signal }),
  buscarJugadores: (texto: string, { signal }: Senal = {}) =>
    pedir<JugadorBusqueda[]>(`/api/jugadores${consulta({ buscar: texto.trim() })}`, { signal }),
  // Estos tres van con la sesión, si hay: el dueño y el admin ven también lo que eligió no mostrar
  perfil: (id: number, { signal }: Senal = {}) => pedir<Perfil>(`/api/jugadores/${id}`, { admin: true, signal }),
  partidos: (id: number, filtros: FiltrosPartidos = {}, { signal }: Senal = {}) =>
    pedir<PartidoJugador[]>(`/api/jugadores/${id}/partidos${consulta(filtros)}`, { admin: true, signal }),
  caraACara: (id: number, rivalId: number, { signal }: Senal = {}) =>
    pedir<CaraACara>(`/api/jugadores/${id}/vs/${rivalId}`, { admin: true, signal }),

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
  /** Lo que cargó la tienda en una cuenta por terminar (link del mail). */
  cuentaPorTerminar: (codigo: string) =>
    pedir<{ email: string; username: string; tienda: string; invitacion: number | null }>('/api/cuenta/terminar/ver', { metodo: 'POST', cuerpo: { codigo } }),
  terminarCuenta: (datos: { codigo: string; password: string; provincia: string }) =>
    pedir<LoginRespuesta>('/api/cuenta/terminar', { metodo: 'POST', cuerpo: datos }),
  olvideClave: (email: string) => pedir<void>('/api/cuenta/olvide-clave', { metodo: 'POST', cuerpo: { email } }),
  /** Con el código del link del mail: cambia la contraseña y deja logueado. */
  nuevaClave: (codigo: string, password: string) =>
    pedir<LoginRespuesta>('/api/cuenta/nueva-clave', { metodo: 'POST', cuerpo: { codigo, password } }),
  miCuenta: ({ signal }: Senal = {}) => pedir<Cuenta>('/api/cuenta', { admin: true, signal }),
  guardarMisDatos: (datos: MisDatos) => pedir<Cuenta>('/api/cuenta', { metodo: 'PUT', cuerpo: datos, admin: true }),
  subirMiFoto: (foto: Blob) => {
    const cuerpo = new FormData()
    cuerpo.append('foto', foto, 'foto.jpg')
    return pedir<Cuenta>('/api/cuenta/foto', { metodo: 'POST', cuerpo, admin: true })
  },
  sacarMiFoto: () => pedir<Cuenta>('/api/cuenta/foto', { metodo: 'DELETE', admin: true }),
  guardarPrivacidad: (privacidad: Privacidad) =>
    pedir<Cuenta>('/api/cuenta/privacidad', { metodo: 'PUT', cuerpo: privacidad, admin: true }),
  borrarMiCuenta: (clave: string) => pedir<void>('/api/cuenta', { metodo: 'DELETE', cuerpo: { clave }, admin: true }),
  /** Cierra las otras sesiones y devuelve una nueva. */
  cambiarMiClave: (actual: string, nueva: string) =>
    pedir<LoginRespuesta>('/api/cuenta/clave', { metodo: 'POST', cuerpo: { actual, nueva }, admin: true }),
  crearEntretienda: (datos: { nombre: string; ligas: number[] }) =>
    pedir<Entretienda>('/api/admin/entretiendas', { metodo: 'POST', cuerpo: datos, admin: true }),
  editarEntretienda: (id: number, datos: { nombre: string; ligas: number[] }) =>
    pedir<Entretienda>(`/api/admin/entretiendas/${id}`, { metodo: 'PUT', cuerpo: datos, admin: true }),
  ligasAprobadas: ({ signal }: Senal = {}) => pedir<Liga[]>('/api/admin/ligas', { admin: true, signal }),
  borrarEvento: (id: number) => pedir<void>(`/api/admin/eventos/${id}`, { metodo: 'DELETE', admin: true }),
  guardarPremios: (id: number, premios: PremioTienda[]) =>
    pedir<Premio[]>(`/api/admin/eventos/${id}/premios`, { metodo: 'POST', cuerpo: { premios }, admin: true }),
  unirJugadores: (origenId: number, destinoId: number) =>
    pedir<JugadorAdmin>('/api/admin/jugadores/merge', { metodo: 'POST', cuerpo: { origenId, destinoId }, admin: true }),
  cuentasDeJugadores: ({ signal }: Senal = {}) => pedir<CuentaJugador[]>('/api/admin/jugadores', { admin: true, signal }),
  cuentaDeJugador: (id: number, { signal }: Senal = {}) => pedir<CuentaJugadorDetalle>(`/api/admin/jugadores/${id}`, { admin: true, signal }),
  sinCuenta: ({ signal }: Senal = {}) => pedir<HistorialSinCuenta[]>('/api/admin/jugadores/sin-cuenta', { admin: true, signal }),
  historialesPendientes: ({ signal }: Senal = {}) => pedir<HistorialPedido[]>('/api/admin/historiales', { admin: true, signal }),
  aprobarHistorial: (id: number) => pedir<void>(`/api/admin/historiales/${id}/aprobar`, { metodo: 'POST', admin: true }),
  rechazarHistorial: (id: number, motivo: string) =>
    pedir<void>(`/api/admin/historiales/${id}/rechazar`, { metodo: 'POST', cuerpo: { motivo }, admin: true }),
  equiposDeTiendas: ({ signal }: Senal = {}) => pedir<MiembroDeTienda[]>('/api/admin/usuarios', { admin: true, signal }),
  separarJugador: (id: number) =>
    pedir<JugadorAdmin>(`/api/admin/jugadores/${id}/separar`, { metodo: 'POST', admin: true }),

  // ------------------------------------------------- panel de una tienda
  // equipo de la tienda (B2)
  equipo: ({ signal }: Senal = {}) => pedir<EquipoTienda>('/api/tienda/equipo', { admin: true, signal }),
  invitar: (invitacion: NuevaInvitacion) =>
    pedir<InvitacionEquipo>('/api/tienda/equipo/invitaciones', { metodo: 'POST', cuerpo: invitacion, admin: true }),
  cancelarInvitacion: (id: number) => pedir<void>(`/api/tienda/equipo/invitaciones/${id}`, { metodo: 'DELETE', admin: true }),
  reenviarInvitacion: (id: number) => pedir<void>(`/api/tienda/equipo/invitaciones/${id}/reenviar`, { metodo: 'POST', admin: true }),
  cambiarRolInvitacion: (id: number, rol: RolTienda) =>
    pedir<InvitacionEquipo>(`/api/tienda/equipo/invitaciones/${id}/rol`, { metodo: 'PUT', cuerpo: { rol }, admin: true }),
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
  subirMiLogo: (logo: File) => {
    const cuerpo = new FormData()
    cuerpo.append('logo', logo)
    return pedir<TiendaDetalle>('/api/tienda/pagina/logo', { metodo: 'POST', cuerpo, admin: true })
  },
  todasLasTiendas: ({ signal }: Senal = {}) => pedir<TiendaDetalle[]>('/api/admin/tiendas', { admin: true, signal }),
  eventosDeMiTienda: (terminados: boolean, { signal }: Senal = {}) => pedir<EventoDeTienda[]>(`/api/tienda/eventos${consulta({ terminados })}`, { admin: true, signal }),
  crearTorneo: (datos: DatosEvento & { nombre: string }) =>
    pedir<EventoAdmin>('/api/tienda/torneos', { metodo: 'POST', cuerpo: datos, admin: true }),
  eventosDelAdmin: ({ signal }: Senal = {}) => pedir<EventoDelAdmin[]>('/api/admin/eventos', { admin: true, signal }),
  crearEventoAdmin: (datos: DatosEvento & DatosDelAdmin) =>
    pedir<EventoAdmin>('/api/admin/eventos', { metodo: 'POST', cuerpo: datos, admin: true }),
  editarEventoAdmin: (id: number, datos: DatosEvento & DatosDelAdmin) =>
    pedir<EventoAdmin>(`/api/admin/eventos/${id}`, { metodo: 'PUT', cuerpo: datos, admin: true }),
  premiosDelAdmin: (id: number, { signal }: Senal = {}) => pedir<Premio[]>(`/api/admin/eventos/${id}/premios`, { admin: true, signal }),
  editarEventoMiTienda: (id: number, datos: DatosEvento) =>
    pedir<EventoAdmin>(`/api/tienda/eventos/${id}`, { metodo: 'PATCH', cuerpo: datos, admin: true }),
  empezarEvento: (id: number) => pedir<EventoAdmin>(`/api/tienda/eventos/${id}/empezar`, { metodo: 'POST', admin: true }),
  listaEvento: (id: number, { signal }: Senal = {}) =>
    pedir<InscripcionesTienda>(`/api/tienda/eventos/${id}/inscripciones`, { admin: true, signal }),
  agregarALista: (id: number, quien: AgregarJugador) =>
    pedir<InscripcionesTienda>(`/api/tienda/eventos/${id}/inscripciones`, { metodo: 'POST', cuerpo: quien, admin: true }),
  sacarDeLista: (id: number, inscripcionId: number) =>
    pedir<InscripcionesTienda>(`/api/tienda/eventos/${id}/inscripciones/${inscripcionId}`, { metodo: 'DELETE', admin: true }),
  marcarPresente: (id: number, inscripcionId: number, presente: boolean) =>
    pedir<InscripcionesTienda>(`/api/tienda/eventos/${id}/inscripciones/${inscripcionId}/presente`,
      { metodo: 'PUT', cuerpo: { presente }, admin: true }),
  todosPresentes: (id: number) =>
    pedir<InscripcionesTienda>(`/api/tienda/eventos/${id}/presentes`, { metodo: 'POST', admin: true }),

  rondas: (id: number, { signal }: Senal = {}) => pedir<Rondas>(`/api/tienda/eventos/${id}/rondas`, { admin: true, signal }),
  generarRonda: (id: number) => pedir<Rondas>(`/api/tienda/eventos/${id}/rondas/generar`, { metodo: 'POST', admin: true }),
  intercambiar: (id: number, jugadorA: number, jugadorB: number) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/rondas/borrador/intercambio`, { metodo: 'POST', cuerpo: { jugadorA, jugadorB }, admin: true }),
  cantidadRondas: (id: number, rondas: number) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/rondas/cantidad`, { metodo: 'PUT', cuerpo: { rondas }, admin: true }),
  descartarBorrador: (id: number) => pedir<Rondas>(`/api/tienda/eventos/${id}/rondas/borrador`, { metodo: 'DELETE', admin: true }),
  publicarRonda: (id: number) => pedir<Rondas>(`/api/tienda/eventos/${id}/rondas/publicar`, { metodo: 'POST', admin: true }),
  drop: (id: number, inscripcionId: number, drop: boolean) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/inscripciones/${inscripcionId}/drop`, { metodo: 'PUT', cuerpo: { drop }, admin: true }),
  /** Con sinCorte, termina con las posiciones del suizo aunque falte jugar el corte. */
  terminarEvento: (id: number, sinCorte = false) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/terminar${sinCorte ? '?sinCorte=true' : ''}`, { metodo: 'POST', admin: true }),
  /** Vuelve a abrir la inscripción si todavía no se publicó ninguna ronda. */
  noEmpezarEvento: (id: number) => pedir<void>(`/api/tienda/eventos/${id}/empezar`, { metodo: 'DELETE', admin: true }),
  pausarReloj: (id: number, pausar: boolean) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/rondas/reloj/pausa`, { metodo: pausar ? 'POST' : 'DELETE', admin: true }),
  /** El usuario de la cuenta con ese email, o null si no hay. */
  /** Sin evento, para invitar al equipo. */
  cuentaDe: (evento: number | null, email: string, { signal }: Senal = {}) =>
    pedir<{ username: string | null }>(evento === null ? '/api/tienda/equipo/cuenta' : `/api/tienda/eventos/${evento}/cuenta`, { metodo: 'POST', cuerpo: { email }, admin: true, signal }),
  avisarSinMazo: (id: number) => pedir<void>(`/api/tienda/eventos/${id}/avisar-mazo`, { metodo: 'POST', admin: true }),
  pasesDeEvento: (id: number, { signal }: Senal = {}) => pedir<PasesEvento>(`/api/tienda/eventos/${id}/pases`, { admin: true, signal }),
  confirmarPasesDeEvento: (id: number) => pedir<PasesEvento>(`/api/tienda/eventos/${id}/pases`, { metodo: 'POST', admin: true }),
  largarReloj: (id: number) => pedir<Rondas>(`/api/tienda/eventos/${id}/rondas/reloj`, { metodo: 'POST', admin: true }),
  resultadoJuez: (id: number, partidoId: number, gamesA: number, gamesB: number) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/partidos/${partidoId}/resultado`, { metodo: 'PUT', cuerpo: { gamesA, gamesB }, admin: true }),
  borrarResultado: (id: number, partidoId: number) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/partidos/${partidoId}/resultado`, { metodo: 'DELETE', admin: true }),
  sancionar: (id: number, sancion: { inscripcionId: number; tipo: TipoSancion; motivo: string }) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/sanciones`, { metodo: 'POST', cuerpo: sancion, admin: true }),
  sacarSancion: (id: number, sancionId: number) =>
    pedir<Rondas>(`/api/tienda/eventos/${id}/sanciones/${sancionId}`, { metodo: 'DELETE', admin: true }),

  // ligas (B16)
  ligasAbiertas: (resumen: ResumenTabla = {}, { signal }: Senal = {}) => pedir<TablaLiga[]>(`/api/ligas${consulta(resumen)}`, { signal }),
  tablaLiga: (id: number, { signal }: Senal = {}, resumen: ResumenTabla = {}) => pedir<TablaLiga>(`/api/ligas/${id}${consulta(resumen)}`, { signal }),
  ligasDeTienda: (tiendaId: number, { signal }: Senal = {}) => pedir<Liga[]>(`/api/tiendas/${tiendaId}/ligas`, { signal }),
  misLigas: ({ signal }: Senal = {}) => pedir<LigaDeTienda[]>('/api/tienda/ligas', { admin: true, signal }),
  miTablaLiga: (id: number, { signal }: Senal = {}) => pedir<TablaLiga>(`/api/tienda/ligas/${id}`, { admin: true, signal }),
  crearLiga: (datos: DatosLiga) => pedir<Liga>('/api/tienda/ligas', { metodo: 'POST', cuerpo: datos, admin: true }),
  editarLiga: (id: number, datos: DatosLiga) => pedir<Liga>(`/api/tienda/ligas/${id}`, { metodo: 'PUT', cuerpo: datos, admin: true }),
  ligasPendientes: ({ signal }: Senal = {}) => pedir<LigaPedida[]>('/api/admin/ligas/pendientes', { admin: true, signal }),
  aprobarLiga: (id: number) => pedir<Liga>(`/api/admin/ligas/${id}/aprobar`, { metodo: 'POST', admin: true }),
  rechazarLiga: (id: number, motivo: string) =>
    pedir<Liga>(`/api/admin/ligas/${id}/rechazar`, { metodo: 'POST', cuerpo: { motivo }, admin: true }),
  borrarLiga: (id: number) => pedir<void>(`/api/tienda/ligas/${id}`, { metodo: 'DELETE', admin: true }),
  reabrirLiga: (id: number) => pedir<TablaLiga>(`/api/tienda/ligas/${id}/reabrir`, { metodo: 'POST', admin: true }),
  quienesRepechaje: (id: number, { signal }: Senal = {}) => pedir<FinalLiga[]>(`/api/tienda/ligas/${id}/repechaje`, { admin: true, signal }),
  agregarFecha: (id: number, inicio: string) => pedir<Liga>(`/api/tienda/ligas/${id}/fechas`, { metodo: 'POST', cuerpo: { inicio }, admin: true }),
  moverFecha: (id: number, eventoId: number, inicio: string) =>
    pedir<Liga>(`/api/tienda/ligas/${id}/fechas/${eventoId}`, { metodo: 'PUT', cuerpo: { inicio }, admin: true }),
  abrirFecha: (id: number, eventoId: number) => pedir<Liga>(`/api/tienda/ligas/${id}/fechas/${eventoId}/abrir`, { metodo: 'POST', admin: true }),
  cerrarLiga: (id: number) => pedir<TablaLiga>(`/api/tienda/ligas/${id}/cerrar`, { metodo: 'POST', admin: true }),
  armarRepechaje: (id: number, inicio: string) =>
    pedir<Repechaje>(`/api/tienda/ligas/${id}/repechaje`, { metodo: 'POST', cuerpo: { inicio }, admin: true }),
  clasificados: (destino: DestinoPase, temporada: number | undefined, { signal }: Senal = {}) =>
    pedir<Clasificado[]>(`/api/clasificados?destino=${destino}${temporada ? `&temporada=${temporada}` : ''}`, { signal }),
  temporadas: ({ signal }: Senal = {}) => pedir<Temporada[]>('/api/temporadas', { signal }),
  cerrarTemporada: () => pedir<Temporada>('/api/admin/temporadas/cerrar', { metodo: 'POST', admin: true }),
  sumarFecha: (id: number, eventoId: number) =>
    pedir<Liga>(`/api/tienda/ligas/${id}/fechas/${eventoId}`, { metodo: 'POST', admin: true }),
  sacarFecha: (id: number, eventoId: number) =>
    pedir<Liga>(`/api/tienda/ligas/${id}/fechas/${eventoId}`, { metodo: 'DELETE', admin: true }),
  ajustarLiga: (id: number, ajuste: { jugadorId: number; puntos: number; motivo: string }) =>
    pedir<TablaLiga>(`/api/tienda/ligas/${id}/ajustes`, { metodo: 'POST', cuerpo: ajuste, admin: true }),
  quitarAjuste: (id: number, ajusteId: number) =>
    pedir<TablaLiga>(`/api/tienda/ligas/${id}/ajustes/${ajusteId}`, { metodo: 'DELETE', admin: true }),

  // jueces asignados por el admin (B15)
  misArbitrajes: ({ signal }: Senal = {}) => pedir<JuezEvento[]>('/api/cuenta/jueces', { admin: true, signal }),
  aceptarArbitraje: (id: number) => pedir<JuezEvento[]>(`/api/cuenta/jueces/${id}/aceptar`, { metodo: 'POST', admin: true }),
  rechazarArbitraje: (id: number) => pedir<JuezEvento[]>(`/api/cuenta/jueces/${id}`, { metodo: 'DELETE', admin: true }),

  // ---- mi mesa (S7)
  /** undefined (204) si no estoy jugando ningún evento. */
  miMesa: ({ signal }: Senal = {}) => pedir<MiMesa | undefined>('/api/cuenta/mesa', { admin: true, signal }),
  vidas: (jugadorId: number, cambio: number) =>
    pedir<MiMesa>('/api/cuenta/mesa/vidas', { metodo: 'POST', cuerpo: { jugadorId, cambio }, admin: true }),
  games: (jugadorId: number, cambio: number) =>
    pedir<MiMesa>('/api/cuenta/mesa/games', { metodo: 'POST', cuerpo: { jugadorId, cambio }, admin: true }),
  turno: (cambio: number) => pedir<MiMesa>('/api/cuenta/mesa/turno', { metodo: 'POST', cuerpo: { cambio }, admin: true }),
  reportar: (gamesMios: number, gamesRival: number) =>
    pedir<MiMesa>('/api/cuenta/mesa/reporte', { metodo: 'POST', cuerpo: { gamesMios, gamesRival }, admin: true }),
  dejarTorneo: () => pedir<MiMesa>('/api/cuenta/mesa/drop', { metodo: 'POST', admin: true }),
  vivo: (id: number, { signal }: Senal = {}) => pedir<Vivo>(`/api/eventos/${id}/vivo`, { signal }),

  // inscripción del jugador
  anotarme: (id: number) => pedir<MiInscripcion>(`/api/eventos/${id}/inscripcion`, { metodo: 'POST', admin: true }),
  bajarme: (id: number) => pedir<void>(`/api/eventos/${id}/inscripcion`, { metodo: 'DELETE', admin: true }),
  cargarLista: (id: number, texto: string) =>
    pedir<void>(`/api/eventos/${id}/inscripcion/lista`, { metodo: 'PUT', cuerpo: { texto }, admin: true }),
  tiendasSeguidas: ({ signal }: Senal = {}) =>
    pedir<number[]>('/api/cuenta/tiendas-seguidas', { admin: true, signal }),
  seguirTienda: (id: number, seguir: boolean) =>
    pedir<void>(`/api/cuenta/tiendas-seguidas/${id}`, { metodo: seguir ? 'PUT' : 'DELETE', admin: true }),
  buscarSinCuenta: (q: string, { signal }: Senal = {}) =>
    pedir<HistorialSinCuenta[]>(`/api/cuenta/historial/buscar?q=${encodeURIComponent(q)}`, { admin: true, signal }),
  /** undefined (204) si no tengo ninguno esperando. */
  miHistorial: ({ signal }: Senal = {}) => pedir<HistorialSinCuenta | undefined>('/api/cuenta/historial', { admin: true, signal }),
  pedirHistorial: (jugadorId: number) => pedir<HistorialSinCuenta>('/api/cuenta/historial', { metodo: 'POST', cuerpo: { jugadorId }, admin: true }),
  cancelarHistorial: () => pedir<void>('/api/cuenta/historial', { metodo: 'DELETE', admin: true }),
  misInscripciones: ({ signal }: Senal = {}) =>
    pedir<MiInscripcion[]>('/api/cuenta/inscripciones', { admin: true, signal }),
  premiosMiTienda: (id: number, { signal }: Senal = {}) => pedir<Premio[]>(`/api/tienda/eventos/${id}/premios`, { admin: true, signal }),
  borrarEventoMiTienda: (id: number) => pedir<void>(`/api/tienda/eventos/${id}`, { metodo: 'DELETE', admin: true }),
  guardarPremiosMiTienda: (id: number, premios: PremioTienda[]) =>
    pedir<Premio[]>(`/api/tienda/eventos/${id}/premios`, { metodo: 'POST', cuerpo: { premios }, admin: true }),
  sumarPremioJuez: (id: number, premio: PremioJuez) =>
    pedir<Premio[]>(`/api/tienda/eventos/${id}/premios/juez`, { metodo: 'POST', cuerpo: premio, admin: true }),
  quitarPremioJuez: (id: number, premioId: number) =>
    pedir<Premio[]>(`/api/tienda/eventos/${id}/premios/juez/${premioId}`, { metodo: 'DELETE', admin: true }),
  estadisticasMiTienda: ({ signal }: Senal = {}) =>
    pedir<EstadisticasTienda>('/api/tienda/estadisticas', { admin: true, signal }),
}
