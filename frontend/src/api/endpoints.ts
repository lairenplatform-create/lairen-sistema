// Un función por endpoint del back (ver la tabla "API propia" del README).

import { consulta, pedir } from './cliente'
import type {
  CaraACara, JugadorUnido, Fecha, FechaAdmin, FechaDetalle, FiltrosFechas, FiltrosPartidos, JugadorAdmin,
  JugadorBusqueda, LoginRespuesta, PartidoJugador, Perfil, Semana, Tabla, Tienda,
  Cuenta, EstadisticasTienda, RespuestaGoogle, Jueces, NuevaCuenta, NuevoUsuario, Premio, Reemplazo, UsuarioPanel,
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
  crearUsuario: (nuevo: NuevoUsuario) =>
    pedir<UsuarioPanel>('/api/admin/usuarios', { metodo: 'POST', cuerpo: nuevo, admin: true }),
  cambiarClave: (id: number, password: string) =>
    pedir<UsuarioPanel>(`/api/admin/usuarios/${id}/clave`, { metodo: 'POST', cuerpo: { password }, admin: true }),
  activarUsuario: (id: number) =>
    pedir<UsuarioPanel>(`/api/admin/usuarios/${id}/activar`, { metodo: 'POST', admin: true }),
  /** Si es el juez activo, hace falta el reemplazo (otro juez o la tienda). */
  desactivarUsuario: (id: number, reemplazo?: Reemplazo) =>
    pedir<UsuarioPanel>(`/api/admin/usuarios/${id}/desactivar${consulta({ reemplazo })}`, { metodo: 'POST', admin: true }),
  borrarUsuario: (id: number, reemplazo?: Reemplazo) =>
    pedir<void>(`/api/admin/usuarios/${id}${consulta({ reemplazo })}`, { metodo: 'DELETE', admin: true }),
  /** null: arbitra la propia tienda. */
  elegirJuez: (tiendaId: number, juezId: number | null) =>
    pedir<Jueces>(`/api/admin/tiendas/${tiendaId}/juez`, { metodo: 'POST', cuerpo: { juezId }, admin: true }),

  // ------------------------------------------------- panel de una tienda
  fechasDeMiTienda: ({ signal }: Senal = {}) => pedir<FechaAdmin[]>('/api/tienda/fechas', { admin: true, signal }),
  borrarFechaMiTienda: (id: number) => pedir<void>(`/api/tienda/fechas/${id}`, { metodo: 'DELETE', admin: true }),
  guardarPremiosMiTienda: (id: number, premios: Premio[]) =>
    pedir<Premio[]>(`/api/tienda/fechas/${id}/premios`, { metodo: 'POST', cuerpo: { premios }, admin: true }),
  noJugadaMiTienda: (semana: number) =>
    pedir<FechaAdmin>(`/api/tienda/semanas/${semana}/no-jugada`, { metodo: 'POST', admin: true }),
  misJueces: ({ signal }: Senal = {}) => pedir<Jueces>('/api/tienda/jueces', { admin: true, signal }),
  /** Solo el usuario de la tienda. null: arbitra la propia tienda. */
  elegirMiJuez: (juezId: number | null) =>
    pedir<Jueces>('/api/tienda/juez', { metodo: 'POST', cuerpo: { juezId }, admin: true }),
  estadisticasMiTienda: ({ signal }: Senal = {}) =>
    pedir<EstadisticasTienda>('/api/tienda/estadisticas', { admin: true, signal }),
}
