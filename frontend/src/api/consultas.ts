// Hooks de TanStack Query para cada endpoint. Las pantallas usan estos hooks, no `api` directo.

import { useEffect, useRef } from 'react'
import { keepPreviousData, QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from './cliente'
import { api } from './endpoints'
import { cadaCuantoMiMesa, cadaCuantoVivo } from '../torneo/enVivo'
import { useSesion } from './useSesion'
import { achicarFoto } from '../ui/achicarFoto'
import { actualizarModos, cerrarSesion, guardarSesion } from './sesion'
import type {
  AgregarJugador, Cuenta, DatosDelAdmin, DatosEvento, DatosLiga, DatosTiendaNueva, DestinoPase, Evento, EventoDetalle, FiltrosEventos, FiltrosPartidos, LadoMesa, MiMesa, NuevaCuenta, NuevaInvitacion, PremioJuez, PremioTienda, RolTienda, TipoSancion, Vivo,
} from './tipos'

/** Cada cuánto se refresca lo que está en vivo. */
const REFRESCO_EN_VIVO_MS = 60_000

export function crearQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Reintenta solo si no hubo conexión o el back falló (el back puede estar despertando);
        // un 400/404 no se arregla reintentando.
        retry: (intentos, error) =>
          intentos < 3 && (!(error instanceof ApiError) || error.sinConexion || error.status >= 500),
        retryDelay: (intento) => Math.min(2_000 * 2 ** intento, 15_000),
        refetchOnWindowFocus: false,
      },
      mutations: { retry: false },
    },
  })
}

/** Claves de caché, para invalidar después de una acción de admin. */
export const claves = {
  tiendas: ['tiendas'] as const,
  tablas: ['tablas'] as const,
  tablaGeneral: ['tablas', 'general'] as const,
  tablaEntretienda: (id: number) => ['tablas', 'entretienda', id] as const,
  entretiendas: ['entretiendas'] as const,
  eventos: ['eventos'] as const,
  listaEventos: (f: FiltrosEventos) => ['eventos', 'lista', f] as const,
  evento: (id: number) => ['eventos', 'detalle', id] as const,
  jugadores: ['jugadores'] as const,
  busqueda: (texto: string) => ['jugadores', 'buscar', texto] as const,
  perfil: (id: number) => ['jugadores', 'perfil', id] as const,
  partidos: (id: number, f: FiltrosPartidos) => ['jugadores', 'partidos', id, f] as const,
  caraACara: (id: number, rivalId: number) => ['jugadores', 'vs', id, rivalId] as const,
  cuentas: ['jugadores', 'cuentas'] as const,
  historiales: ['jugadores', 'historiales'] as const,
  equipo: ['mi-tienda', 'equipo'] as const,
  misInvitaciones: ['miCuenta', 'invitaciones'] as const,
  misArbitrajes: ['miCuenta', 'jueces'] as const,
  misLigas: ['miTienda', 'ligas'] as const,
  ligasAbiertas: ['ligas', 'abiertas'] as const,
  tablaLiga: (id: number) => ['ligas', id] as const,
  ligasDeTienda: (tiendaId: number) => ['ligas', 'tienda', tiendaId] as const,
  miPedidoTienda: ['miCuenta', 'tienda'] as const,
  pedidosTienda: ['pedidos-tienda'] as const,
  todasLasTiendas: ['tiendas', 'todas'] as const,
  tiendasActivas: ['tiendas', 'activas'] as const,
  tienda: (id: number) => ['tiendas', 'una', id] as const,
  miPagina: ['tienda', 'pagina'] as const,
  miCuenta: ['miCuenta'] as const,
  miTiendaEventos: ['mi-tienda', 'eventos'] as const,
  listaEvento: (id: number) => ['mi-tienda', 'lista', id] as const,
  inscriptos: (id: number) => ['eventos', 'inscriptos', id] as const,
  misInscripciones: ['miCuenta', 'inscripciones'] as const,
  tiendasSeguidas: ['miCuenta', 'tiendas-seguidas'] as const,
  miHistorial: ['miCuenta', 'historial'] as const,
  rondas: (id: number) => ['mi-tienda', 'rondas', id] as const,
  miMesa: ['miCuenta', 'mesa'] as const,
  vivo: (id: number) => ['eventos', 'vivo', id] as const,
  miTiendaEstadisticas: ['mi-tienda', 'estadisticas'] as const,
}

// -------------------------------------------------------------- públicos

export function useTiendas() {
  return useQuery({
    queryKey: claves.tiendas,
    queryFn: ({ signal }) => api.tiendas({ signal }),
    staleTime: Infinity, // las tiendas son fijas
  })
}

const PUESTOS_DEL_RESUMEN = 8 // los que muestra el inicio

/** Qué pedir de una tabla que se muestra en una lista: los primeros puestos y el mío. `listo` cuando ya se sabe quién soy. */
function useResumen() {
  const esJugador = useSesion()?.rol === 'JUGADOR'
  const cuenta = useMiCuenta({ enabled: esJugador })
  return { resumen: { primeros: PUESTOS_DEL_RESUMEN, jugador: cuenta.data?.jugadorId ?? undefined }, listo: !esJugador || !cuenta.isPending }
}

/** La tabla general para una lista. */
export function useResumenGeneral({ enabled = true } = {}) {
  const { resumen, listo } = useResumen()
  return useQuery({ queryKey: [...claves.tablaGeneral, resumen], queryFn: ({ signal }) => api.tablaGeneral(resumen, { signal }), enabled: enabled && listo })
}

export function useTablaGeneral({ enVivo = false, enabled = true } = {}) {
  return useQuery({
    queryKey: claves.tablaGeneral,
    queryFn: ({ signal }) => api.tablaGeneral({}, { signal }),
    enabled,
    refetchInterval: enVivo ? REFRESCO_EN_VIVO_MS : false,
  })
}

/** B19: los Entretienda, del más nuevo al más viejo. */
export function useEntretiendas() {
  return useQuery({ queryKey: claves.entretiendas, queryFn: ({ signal }) => api.entretiendas({ signal }) })
}

export function useTablaEntretienda(id: number | undefined) {
  return useQuery({
    queryKey: claves.tablaEntretienda(id ?? 0),
    queryFn: ({ signal }) => api.tablaEntretienda(id!, { signal }),
    enabled: id !== undefined,
  })
}

/** B19: el admin crea, cambia o borra un Entretienda. */
export function useCambioEntretienda() {
  const invalidar = useInvalidarTodo()
  return useMutation({
    mutationFn: (p: { crear: { nombre: string; ligas: number[] } } | { editar: number; datos: { nombre: string; ligas: number[] } }): Promise<unknown> =>
      'crear' in p ? api.crearEntretienda(p.crear) : api.editarEntretienda(p.editar, p.datos),
    onSuccess: invalidar,
  })
}

export function useLigasAprobadas() {
  return useQuery({ queryKey: ['ligas', 'aprobadas'], queryFn: ({ signal }) => api.ligasAprobadas({ signal }) })
}

export function useEventos(filtros: FiltrosEventos, { enVivo = false, enabled = true } = {}) {
  return useQuery({
    queryKey: claves.listaEventos(filtros),
    queryFn: ({ signal }) => api.eventos(filtros, { signal }),
    enabled,
    refetchInterval: enVivo ? REFRESCO_EN_VIVO_MS : false,
    placeholderData: keepPreviousData,
  })
}

/** Los próximos más cercanos, para el inicio: primero los de las tiendas que sigo. */
export function useProximos(primeros: number, provincia: string) {
  const { ids, listo } = useTiendasSeguidas()
  return useEventos({ estado: 'PROXIMA', primeros, provincia, seguidas: ids.join() }, { enabled: listo })
}

/** Eventos que se están jugando ahora (para el banner y la pestaña "En vivo"). */
export function useEventosEnCurso() {
  return useEventos({ estado: 'EN_CURSO' }, { enVivo: true })
}

/** Los que faltan jugar, del más lejano al que ya empezó. */
export function useEventosPorJugar({ enabled = true } = {}) {
  const enCurso = useEventos({ estado: 'EN_CURSO' }, { enabled }), proximos = useEventos({ estado: 'PROXIMA' }, { enabled })
  const cuando = (e: Evento) => e.inicio ?? '9999'
  return {
    data: proximos.data && enCurso.data && [...proximos.data, ...enCurso.data].sort((a, b) => cuando(b).localeCompare(cuando(a))),
    isPending: enCurso.isPending || proximos.isPending,
    error: enCurso.error ?? proximos.error,
    refetch: () => Promise.all([enCurso.refetch(), proximos.refetch()]),
  }
}

/** Detalle de un evento. Si está en curso se refresca sola (o siempre, con enVivo). */
export function useEvento(id: number | undefined, { enVivo = false } = {}) {
  return useQuery({
    queryKey: claves.evento(id ?? 0),
    queryFn: ({ signal }) => api.evento(id!, { signal }),
    enabled: id !== undefined,
    refetchInterval: (q) => (enVivo || q.state.data?.evento.estado === 'EN_CURSO' ? REFRESCO_EN_VIVO_MS : false),
  })
}

/** Los partidos de una ronda que el detalle trajo vacía. */
export function useRonda(id: number, ronda: number | undefined) {
  return useQuery({
    queryKey: [...claves.evento(id), 'ronda', ronda],
    queryFn: async ({ signal }) => (await api.rondasDeEvento(id, { ronda: ronda! }, { signal }))[0]?.partidos ?? [],
    enabled: ronda !== undefined,
  })
}

/** Mis partidos en las rondas que ya pasaron; se vuelven a pedir cuando sale otra. */
export function useMisRondas(id: number, jugador: number, rondas: number) {
  return useQuery({
    queryKey: [...claves.evento(id), 'jugador', jugador, rondas],
    queryFn: ({ signal }) => api.rondasDeEvento(id, { jugador }, { signal }),
    enabled: rondas > 1,
    placeholderData: keepPreviousData,
  })
}

export function useBuscarJugadores(texto: string, { enabled = true } = {}) {
  return useQuery({
    queryKey: claves.busqueda(texto.trim()),
    queryFn: ({ signal }) => api.buscarJugadores(texto, { signal }),
    placeholderData: keepPreviousData, enabled,
  })
}

export function usePerfil(id: number | undefined) {
  return useQuery({
    queryKey: claves.perfil(id ?? 0),
    queryFn: ({ signal }) => api.perfil(id!, { signal }),
    enabled: id !== undefined,
  })
}

export function usePartidos(id: number | undefined, filtros: FiltrosPartidos = {}) {
  return useQuery({
    queryKey: claves.partidos(id ?? 0, filtros),
    queryFn: ({ signal }) => api.partidos(id!, filtros, { signal }),
    enabled: id !== undefined,
    placeholderData: keepPreviousData,
  })
}

export function useCaraACara(id: number | undefined, rivalId: number | undefined) {
  return useQuery({
    queryKey: claves.caraACara(id ?? 0, rivalId ?? 0),
    queryFn: ({ signal }) => api.caraACara(id!, rivalId!, { signal }),
    enabled: id !== undefined && rivalId !== undefined && id !== rivalId,
  })
}

// ----------------------------------------------------------------- admin

export function useLogin() {
  return useMutation({
    mutationFn: ({ usuario, clave }: { usuario: string; clave: string }) => api.login(usuario, clave),
    onSuccess: guardarSesion,
  })
}

/** Después de cualquier cambio de admin, todo lo derivado (tablas, eventos, perfiles) puede cambiar. */
function useInvalidarTodo() {
  const qc = useQueryClient()
  return () => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'tiendas' })
}

export function useBorrarEvento(admin: boolean) {
  const invalidar = useInvalidarTodo()
  return useMutation({
    mutationFn: admin ? api.borrarEvento : api.borrarEventoMiTienda,
    onSuccess: () => void invalidar(), // sin esperar: la pantalla del evento borrado daría 404 antes de irse
  })
}

export function useUnirJugadores() {
  const invalidar = useInvalidarTodo()
  return useMutation({
    mutationFn: ({ origenId, destinoId }: { origenId: number; destinoId: number }) =>
      api.unirJugadores(origenId, destinoId),
    onSuccess: invalidar,
  })
}

/** Las cuentas de los jugadores (admin). */
export function useCuentasDeJugadores() {
  return useQuery({ queryKey: claves.cuentas, queryFn: ({ signal }) => api.cuentasDeJugadores({ signal }) })
}

export function useCuentaDeJugador(id: number | undefined) {
  return useQuery({ queryKey: [...claves.cuentas, id], queryFn: ({ signal }) => api.cuentaDeJugador(id!, { signal }), enabled: id !== undefined })
}

/** Los que jugaron y no tienen cuenta (admin). */
export function useSinCuenta() {
  return useQuery({ queryKey: ['jugadores', 'sin-cuenta'], queryFn: ({ signal }) => api.sinCuenta({ signal }) })
}

/** Los pedidos para sumar un historial (admin). */
export function useHistorialesPendientes() {
  return useQuery({ queryKey: claves.historiales, queryFn: ({ signal }) => api.historialesPendientes({ signal }) })
}

export function useResolverHistorial() {
  const invalidar = useInvalidarTodo()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo?: string }) => motivo ? api.rechazarHistorial(id, motivo) : api.aprobarHistorial(id),
    onSuccess: invalidar,
  })
}

/** Quién está en el equipo de cada tienda (admin). */
export function useEquipos() {
  return useQuery({ queryKey: ['tiendas', 'equipos'], queryFn: ({ signal }) => api.equiposDeTiendas({ signal }) })
}

export function useSepararJugador() {
  const invalidar = useInvalidarTodo()
  return useMutation({ mutationFn: (id: number) => api.separarJugador(id), onSuccess: invalidar })
}

// ------------------------------------------------------- equipo de la tienda (B2)

export function useEquipo() {
  return useQuery({ queryKey: claves.equipo, queryFn: ({ signal }) => api.equipo({ signal }) })
}

/** Una mutación del equipo que, al terminar, vuelve a traer el equipo. */
function useCambioDeEquipo<T, R>(cambio: (dato: T) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: cambio, onSuccess: () => qc.invalidateQueries({ queryKey: claves.equipo }) })
}

export const useInvitar = () => useCambioDeEquipo((invitacion: NuevaInvitacion) => api.invitar(invitacion))
export const useCancelarInvitacion = () => useCambioDeEquipo((id: number) => api.cancelarInvitacion(id))
export const useReenviarInvitacion = () => useCambioDeEquipo((id: number) => api.reenviarInvitacion(id))
export const useCambiarRolInvitacion = () => useCambioDeEquipo(({ id, rol }: { id: number; rol: RolTienda }) => api.cambiarRolInvitacion(id, rol))
export const useCambiarRol = () => useCambioDeEquipo(({ id, rol }: { id: number; rol: RolTienda }) => api.cambiarRol(id, rol))
export const useSacarDelEquipo = () => useCambioDeEquipo((id: number) => api.sacarDelEquipo(id))

/** Las invitaciones que recibió (Mi cuenta). */
export function useMisInvitaciones() {
  return useQuery({ queryKey: claves.misInvitaciones, queryFn: ({ signal }) => api.misInvitaciones({ signal }) })
}

/** Acepta y deja la sesión con los modos nuevos (aparece la tienda en el selector de modo). */
export function useAceptarInvitacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.aceptarInvitacion(id),
    onSuccess: (sesion) => {
      actualizarModos(sesion)
      qc.invalidateQueries({ queryKey: claves.misInvitaciones })
    },
  })
}

export function useRechazarInvitacion() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: number) => api.rechazarInvitacion(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: claves.misInvitaciones }),
  })
}

// ------------------------------------------------------- panel de tienda

/** Los que faltan jugar, o los terminados. El back viejo manda todos juntos: quien los muestra igual filtra. */
export function useEventosDeMiTienda({ terminados = false, enabled = true } = {}) {
  return useQuery({ queryKey: [...claves.miTiendaEventos, terminados], queryFn: ({ signal }) => api.eventosDeMiTienda(terminados, { signal }), enabled })
}

export function usePremiosMiTienda(id: number) {
  return useQuery({ queryKey: ['mi-tienda', 'premios', id], queryFn: ({ signal }) => api.premiosMiTienda(id, { signal }) })
}

export function useEstadisticasMiTienda() {
  return useQuery({ queryKey: claves.miTiendaEstadisticas, queryFn: ({ signal }) => api.estadisticasMiTienda({ signal }) })
}

/** B12: el juez suma o saca sus premios (premioId para sacar). */
export function usePremioJuez(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (p: { sumar: PremioJuez } | { quitar: number }) =>
      'sumar' in p ? api.sumarPremioJuez(id, p.sumar) : api.quitarPremioJuez(id, p.quitar),
    onSuccess: () => qc.invalidateQueries({ queryKey: claves.evento(id) }),
  })
}

// ------------------------------------------------------- cuenta de jugador

export function useRegistrar() {
  return useMutation({ mutationFn: (nueva: NuevaCuenta) => api.registrar(nueva) })
}

/** Confirma el email con el código del link y deja la sesión iniciada. */
export function useConfirmarCuenta() {
  return useMutation({ mutationFn: (codigo: string) => api.confirmarCuenta(codigo), onSuccess: guardarSesion })
}

export function useReenviarConfirmacion() {
  return useMutation({ mutationFn: (email: string) => api.reenviarConfirmacion(email) })
}

export function useOlvideClave() {
  return useMutation({ mutationFn: (email: string) => api.olvideClave(email) })
}

export function useCuentaPorTerminar(codigo: string) {
  return useQuery({ queryKey: ['por-terminar', codigo], queryFn: () => api.cuentaPorTerminar(codigo), enabled: codigo !== '', retry: false, staleTime: Infinity })
}

export function useTerminarCuenta() {
  return useMutation({ mutationFn: api.terminarCuenta, onSuccess: guardarSesion })
}

/** Elige la contraseña nueva con el código del link y deja la sesión iniciada. */
export function useNuevaClave() {
  return useMutation({
    mutationFn: ({ codigo, password }: { codigo: string; password: string }) => api.nuevaClave(codigo, password),
    onSuccess: guardarSesion,
  })
}

export function useMiCuenta({ enabled = true } = {}) {
  return useQuery({ queryKey: claves.miCuenta, queryFn: ({ signal }) => api.miCuenta({ signal }), enabled })
}

/** Un cambio de mi cuenta: queda lo que devuelve el back, y se actualiza donde sale mi nombre o mi foto. */
function useCambiarCuenta<T>(cambiar: (datos: T) => Promise<Cuenta>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: cambiar,
    onSuccess: (cuenta) => {
      qc.setQueryData(claves.miCuenta, cuenta)
      for (const queryKey of [['sesion'], claves.jugadores, claves.tablas, claves.eventos]) void qc.invalidateQueries({ queryKey })
    },
  })
}

export const useGuardarMisDatos = () => useCambiarCuenta(api.guardarMisDatos)
export const useSubirMiFoto = () => useCambiarCuenta(async (foto: File) => api.subirMiFoto(await achicarFoto(foto)))
export const useSacarMiFoto = () => useCambiarCuenta<void>(api.sacarMiFoto)
export const useGuardarPrivacidad = () => useCambiarCuenta(api.guardarPrivacidad)

/** Borra la cuenta y cierra la sesión. */
export function useBorrarMiCuenta() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.borrarMiCuenta,
    onSuccess: () => {
      cerrarSesion()
      qc.clear()
    },
  })
}

/** Cambia la contraseña: las otras sesiones se cierran y esta sigue con el token nuevo. */
export function useCambiarMiClave() {
  return useMutation({
    mutationFn: ({ actual, nueva }: { actual: string; nueva: string }) => api.cambiarMiClave(actual, nueva),
    onSuccess: guardarSesion,
  })
}

/** Entrar con Google: si ya tenía cuenta, deja la sesión iniciada; si no, devuelve el registro pendiente. */
export function useEntrarConGoogle() {
  return useMutation({
    mutationFn: (credencial: string) => api.entrarConGoogle(credencial),
    onSuccess: (r) => {
      if (r.sesion) guardarSesion(r.sesion)
    },
  })
}

export function useCompletarGoogle() {
  return useMutation({
    mutationFn: ({ permiso, nombre, username }: { permiso: string; nombre: string; username: string }) =>
      api.completarGoogle(permiso, nombre, username),
    onSuccess: guardarSesion,
  })
}

// -------------------------------------------------------------- inscripción (S5)

/** Quién va (público). Se refresca solo mientras la página está abierta, por si alguien se anota. */
export function useInscriptos(id: number | undefined, { enabled = true } = {}) {
  return useQuery({
    queryKey: claves.inscriptos(id ?? 0),
    queryFn: ({ signal }) => api.inscriptos(id!, { signal }),
    enabled: enabled && id !== undefined,
    refetchInterval: 60_000,
  })
}

/** Lo que se guarda en el formulario de un evento. `id` si ya existe; `liga` si va a ser una fecha; `admin` si lo guarda el admin. */
export interface GuardarEvento { id?: number; datos: DatosEvento; premios: PremioTienda[]; liga?: number; admin?: DatosDelAdmin }

/** Crea o cambia el evento, con sus premios y su liga. */
export function useGuardarEvento() {
  const invalidar = useInvalidarTodo()
  const creado = useRef<number | undefined>(undefined) // si falla a mitad de camino, el segundo intento no crea otro
  return useMutation({
    mutationFn: async ({ id = creado.current, datos, premios, liga, admin }: GuardarEvento) => {
      const nuevo = !id
      if (id) await (admin ? api.editarEventoAdmin(id, { ...datos, ...admin }) : api.editarEventoMiTienda(id, datos))
      else id = creado.current = (await (admin ? api.crearEventoAdmin({ ...datos, ...admin }) : api.crearTorneo(datos))).id
      if (premios.length || !nuevo) await (admin ? api.guardarPremios : api.guardarPremiosMiTienda)(id, premios)
      if (liga) await api.sumarFecha(liga, id)
      return id
    },
    onSuccess: invalidar,
  })
}

/** Los eventos sin terminar de todas las tiendas, para el admin. */
export function useEventosDelAdmin() {
  return useQuery({ queryKey: ['eventosDelAdmin'], queryFn: ({ signal }) => api.eventosDelAdmin({ signal }), refetchInterval: (q) => (q.state.data?.some((e) => e.estado === 'EN_CURSO') ? 20_000 : false) })
}

export function usePremiosDelAdmin(id: number) {
  return useQuery({ queryKey: ['eventosDelAdmin', 'premios', id], queryFn: ({ signal }) => api.premiosDelAdmin(id, { signal }) })
}

export function useListaEvento(id: number | undefined) {
  return useQuery({
    queryKey: claves.listaEvento(id ?? 0),
    queryFn: ({ signal }) => api.listaEvento(id!, { signal }),
    enabled: id !== undefined,
    refetchInterval: 30_000, // la gente se anota mientras la tienda mira
  })
}

/** Cambios en la lista de un evento: la respuesta ya es la lista nueva. */
function useCambioLista<V>(id: number, cambio: (variables: V) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: cambio,
    onSuccess: (lista) => {
      if (lista && typeof lista === 'object' && 'anotados' in lista) qc.setQueryData(claves.listaEvento(id), lista)
      void qc.invalidateQueries({ queryKey: claves.listaEvento(id) })
      void qc.invalidateQueries({ queryKey: claves.eventos })
      void qc.invalidateQueries({ queryKey: claves.miTiendaEventos })
    },
  })
}

export const useAgregarALista = (id: number) => useCambioLista(id, (quien: AgregarJugador) => api.agregarALista(id, quien))
export const useSacarDeLista = (id: number) => useCambioLista(id, (inscripcionId: number) => api.sacarDeLista(id, inscripcionId))
export const useMarcarPresente = (id: number) =>
  useCambioLista(id, ({ inscripcionId, presente }: { inscripcionId: number; presente: boolean }) =>
    api.marcarPresente(id, inscripcionId, presente))
export const useTodosPresentes = (id: number) => useCambioLista(id, () => api.todosPresentes(id))

export function useMisInscripciones({ enabled = true } = {}) {
  return useQuery({ queryKey: claves.misInscripciones, queryFn: ({ signal }) => api.misInscripciones({ signal }), enabled })
}

/** Las tiendas que sigo (con cuenta de jugador). `primero` pone lo de esas tiendas adelante, sin cambiar el resto del orden. */
export function useTiendasSeguidas() {
  const esJugador = !!useSesion()?.modos.jugador
  const { data: ids = [], isPending } = useQuery({
    queryKey: claves.tiendasSeguidas, queryFn: ({ signal }) => api.tiendasSeguidas({ signal }), enabled: esJugador })
  const sigo = (tiendaId: number) => ids.includes(tiendaId)
  return {
    ids, listo: !esJugador || !isPending, sigo,
    primero: <T,>(lista: T[], tiendaDe: (x: T) => number) => [...lista].sort((a, b) => Number(sigo(tiendaDe(b))) - Number(sigo(tiendaDe(a)))),
  }
}

export function useSeguirTienda(id: number) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (seguir: boolean) => api.seguirTienda(id, seguir),
    onSuccess: () => qc.invalidateQueries({ queryKey: claves.tiendasSeguidas }),
  })
}

/** Los jugadores sin cuenta con ese texto en el nombre. */
export function useBuscarSinCuenta(q: string) {
  return useQuery({ queryKey: [...claves.miHistorial, q], queryFn: ({ signal }) => api.buscarSinCuenta(q, { signal }), enabled: q !== '' })
}

/** Mi pedido para sumar un historial, o null si no espera ninguno. */
export function useMiHistorial() {
  return useQuery({ queryKey: claves.miHistorial, queryFn: async ({ signal }) => (await api.miHistorial({ signal })) ?? null })
}

export function usePedirHistorial() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: api.pedirHistorial, onSuccess: (pedido) => qc.setQueryData(claves.miHistorial, pedido) })
}

export function useCancelarHistorial() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: api.cancelarHistorial, onSuccess: () => qc.setQueryData(claves.miHistorial, null) })
}

/** Anotarme o bajarme de un evento con mi cuenta. */
export function useAnotarme(id: number) {
  const qc = useQueryClient()
  const refrescar = () => {
    void qc.invalidateQueries({ queryKey: claves.inscriptos(id) })
    void qc.invalidateQueries({ queryKey: claves.misInscripciones })
  }
  return {
    anotar: useMutation({ mutationFn: () => api.anotarme(id), onSuccess: refrescar }),
    bajar: useMutation({ mutationFn: () => api.bajarme(id), onSuccess: refrescar }),
    lista: useMutation({ mutationFn: (texto: string) => api.cargarLista(id, texto), onSuccess: refrescar }),
  }
}

// -------------------------------------------------------------- rondas (S6)

export function useRondas(id: number | undefined) {
  return useQuery({
    queryKey: claves.rondas(id ?? 0),
    queryFn: ({ signal }) => api.rondas(id!, { signal }),
    enabled: id !== undefined,
    refetchInterval: 20_000, // los resultados llegan mientras el juez mira
  })
}

/** Acciones sobre las rondas: la respuesta ya es el estado nuevo. */
function useCambioRondas<V>(id: number, cambio: (variables: V) => Promise<import('./tipos').Rondas>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: cambio,
    onSuccess: (rondas) => {
      qc.setQueryData(claves.rondas(id), rondas)
      void qc.invalidateQueries({ queryKey: claves.eventos })
      void qc.invalidateQueries({ queryKey: claves.miTiendaEventos })
      void qc.invalidateQueries({ queryKey: claves.tablas })
    },
  })
}

export const useGenerarRonda = (id: number) => useCambioRondas(id, () => api.generarRonda(id))
export const useIntercambiar = (id: number) =>
  useCambioRondas(id, ({ a, b }: { a: number; b: number }) => api.intercambiar(id, a, b))
export const usePublicarRonda = (id: number) => useCambioRondas(id, () => api.publicarRonda(id))
export const useDrop = (id: number) =>
  useCambioRondas(id, ({ inscripcionId, drop }: { inscripcionId: number; drop: boolean }) => api.drop(id, inscripcionId, drop))
export const useCantidadRondas = (id: number) => useCambioRondas(id, (rondas: number) => api.cantidadRondas(id, rondas))
export const useTerminarEvento = (id: number) => useCambioRondas(id, (sinCorte: boolean) => api.terminarEvento(id, sinCorte))
export const useLargarReloj = (id: number) => useCambioRondas(id, () => api.largarReloj(id))
export const usePausarReloj = (id: number) => useCambioRondas(id, (pausar: boolean) => api.pausarReloj(id, pausar))
/** Arma lo que sigue y lo publica de una: las llaves no pasan por el borrador. */
export const usePublicarLlaves = (id: number) => useCambioRondas(id, async (borrador: boolean) => {
  if (!borrador) await api.generarRonda(id)
  return api.publicarRonda(id)
})
/** Cierra la inscripción y arma las mesas de la primera ronda. */
export const useArmarLasMesas = (id: number) => useCambioEvento(id, async () => {
  await api.empezarEvento(id)
  return api.generarRonda(id)
})
/** Cancela el borrador: el de la primera ronda vuelve a abrir la inscripción. */
export const useCancelarMesas = (id: number) => useCambioEvento(id, (primera: boolean) => (primera ? api.noEmpezarEvento(id) : api.descartarBorrador(id)))

/** Un cambio que pasa el evento de "por jugar" a "en juego" o al revés: se vuelve a pedir todo lo suyo. */
function useCambioEvento<V>(id: number, cambio: (variables: V) => Promise<unknown>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: cambio,
    // también si falla: pudo empezar y no armar la ronda
    onSettled: () => Promise.all([claves.rondas(id), claves.listaEvento(id), claves.eventos, claves.miTiendaEventos]
      .map((queryKey) => qc.invalidateQueries({ queryKey }))),
  })
}

/** El usuario de la cuenta con ese email; null si no tiene. */
export function useCuentaDe(evento: number | null, email: string) {
  return useQuery({
    queryKey: ['mi-tienda', 'cuenta', email],
    queryFn: async ({ signal }) => (await api.cuentaDe(evento, email, { signal })).username,
    enabled: email !== '',
  })
}

export const useAvisarSinMazo = (id: number) => useMutation({ mutationFn: () => api.avisarSinMazo(id) })

/** Los pases que da un evento terminado. */
export function usePasesDeEvento(id: number, { enabled = true } = {}) {
  return useQuery({ queryKey: ['pases', 'evento', id], queryFn: ({ signal }) => api.pasesDeEvento(id, { signal }), enabled })
}

export function useConfirmarPasesDeEvento(id: number) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => api.confirmarPasesDeEvento(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['pases'] }) })
}
/** El juez carga (games) o borra (null) el resultado de una mesa. */
export const useResultadoJuez = (id: number) =>
  useCambioRondas(id, ({ partidoId, games }: { partidoId: number; games: [number, number] | null }) =>
    games ? api.resultadoJuez(id, partidoId, games[0], games[1]) : api.borrarResultado(id, partidoId))

/** B13: el juez sanciona (con motivo) o saca una sanción (sancionId). */
export const useSancion = (id: number) =>
  useCambioRondas(id, (p: { inscripcionId: number; tipo: TipoSancion; motivo: string } | { sacar: number }) =>
    'sacar' in p ? api.sacarSancion(id, p.sacar) : api.sancionar(id, p))

// -------------------------------------------------------------- ligas (B16)

/** Las ligas en juego para una lista: de cada tabla, los primeros puestos y el mío. */
export function useResumenLigas() {
  const { resumen, listo } = useResumen()
  return useQuery({ queryKey: [...claves.ligasAbiertas, resumen], queryFn: ({ signal }) => api.ligasAbiertas(resumen, { signal }), enabled: listo })
}

export function useResumenLiga(id: number) {
  const { resumen, listo } = useResumen()
  return useQuery({ queryKey: [...claves.tablaLiga(id), resumen], queryFn: ({ signal }) => api.tablaLiga(id, { signal }, resumen), enabled: listo })
}

/** Las ligas en juego, cada una con su tabla entera. */
export function useLigasAbiertas({ enabled = true } = {}) {
  return useQuery({ queryKey: claves.ligasAbiertas, queryFn: ({ signal }) => api.ligasAbiertas({}, { signal }), enabled })
}

export function useTablaLiga(id: number | undefined) {
  return useQuery({ queryKey: claves.tablaLiga(id ?? 0), queryFn: ({ signal }) => api.tablaLiga(id!, { signal }), enabled: id !== undefined })
}

export function useLigasDeTienda(tiendaId: number, { enabled = true } = {}) {
  return useQuery({ queryKey: claves.ligasDeTienda(tiendaId), queryFn: ({ signal }) => api.ligasDeTienda(tiendaId, { signal }), enabled })
}

export function useMisLigas({ enabled = true } = {}) {
  return useQuery({ queryKey: claves.misLigas, queryFn: ({ signal }) => api.misLigas({ signal }), enabled })
}

/** La tabla de una liga de mi tienda, aunque todavía no esté aprobada. */
export function useMiTablaLiga(id: number | undefined) {
  return useQuery({ queryKey: [...claves.misLigas, id], queryFn: ({ signal }) => api.miTablaLiga(id!, { signal }), enabled: id !== undefined })
}

/** Crea o cambia una liga de mi tienda; sus fechas son eventos, así que se vuelve a pedir todo lo de la tienda. */
export function useGuardarLiga() {
  const alCambiar = useAlCambiarLigas()
  return useMutation({
    mutationFn: ({ id, datos }: { id?: number; datos: DatosLiga }) => id ? api.editarLiga(id, datos) : api.crearLiga(datos),
    onSuccess: alCambiar,
  })
}

type CambioFecha = { agregar: string } | { mover: number; inicio: string } | { abrir: number } | { sacar: number }

/** Agregar, correr, abrir o sacar una fecha de la liga. */
export function useCambioFecha(liga: number) {
  const alCambiar = useAlCambiarLigas()
  return useMutation({
    mutationFn: (p: CambioFecha) => 'agregar' in p ? api.agregarFecha(liga, p.agregar) : 'mover' in p ? api.moverFecha(liga, p.mover, p.inicio)
      : 'abrir' in p ? api.abrirFecha(liga, p.abrir) : api.sacarFecha(liga, p.sacar),
    onSuccess: alCambiar,
  })
}

export function useCerrarLiga(id: number) {
  const alCambiar = useAlCambiarLigas()
  return useMutation({ mutationFn: (que: 'cerrar' | 'reabrir') => que === 'cerrar' ? api.cerrarLiga(id) : api.reabrirLiga(id), onSuccess: alCambiar })
}

export function useBorrarLiga() {
  const invalidar = useInvalidarTodo()
  return useMutation({ mutationFn: api.borrarLiga, onSuccess: () => void invalidar() }) // sin esperar, igual que useBorrarEvento
}

function useAlCambiarLigas() {
  const qc = useQueryClient()
  return () => Promise.all([['miTienda'], ['ligas'], ['pases']].map((queryKey) => qc.invalidateQueries({ queryKey })))
}

/** Los que juegan el repechaje de una liga cerrada. */
export function useQuienesRepechaje(id: number, { enabled = true } = {}) {
  return useQuery({ queryKey: [...claves.misLigas, id, 'repechaje'], queryFn: ({ signal }) => api.quienesRepechaje(id, { signal }), enabled })
}

/** B20: la tienda arma el repechaje de una liga cerrada con pase; el evento aparece en sus eventos. */
export function useArmarRepechaje() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ liga, inicio }: { liga: number; inicio: string }) => api.armarRepechaje(liga, inicio),
    onSuccess: () => Promise.all([qc.invalidateQueries({ queryKey: ['miTienda'] }), qc.invalidateQueries({ queryKey: ['ligas'] })]),
  })
}

/** B17: las ligas que esperan la aprobación del admin. */
export function useLigasPendientes() {
  return useQuery({ queryKey: ['ligas', 'pendientes'], queryFn: ({ signal }) => api.ligasPendientes({ signal }) })
}

/** B18: las oficiales o con pase aprobadas y sin cerrar; las cierra el admin. */
/** B22: la lista pública de clasificados al Nacional o al Cónclave (B24) de una temporada (B23; sin año, la abierta). */
export function useClasificados(destino: DestinoPase, temporada?: number) {
  return useQuery({ queryKey: ['pases', 'clasificados', destino, temporada], queryFn: ({ signal }) => api.clasificados(destino, temporada, { signal }) })
}

/** B23: las temporadas, la más nueva primero. */
export function useTemporadas() {
  return useQuery({ queryKey: ['pases', 'temporadas'], queryFn: ({ signal }) => api.temporadas({ signal }) })
}

/** B23: el admin cierra la temporada abierta y abre la siguiente. */
export function useCerrarTemporada() {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => api.cerrarTemporada(), onSuccess: () => qc.invalidateQueries({ queryKey: ['pases'] }) })
}

export function useRevisarLiga() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo?: string }) => motivo ? api.rechazarLiga(id, motivo) : api.aprobarLiga(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['ligas'] }),
  })
}

/** Sumar o sacar un ajuste de puntos. */
export function useAjusteLiga(id: number) {
  const alCambiar = useAlCambiarLigas()
  return useMutation({
    mutationFn: (p: { jugadorId: number; puntos: number; motivo: string } | { quitar: number }) =>
      'quitar' in p ? api.quitarAjuste(id, p.quitar) : api.ajustarLiga(id, p),
    onSuccess: alCambiar,
  })
}

// -------------------------------------------------------------- jueces asignados (B15)

/** Los eventos a los que me asignó el admin como juez (Mi cuenta). */
export function useMisArbitrajes() {
  return useQuery({ queryKey: claves.misArbitrajes, queryFn: ({ signal }) => api.misArbitrajes({ signal }) })
}

export function useResponderArbitraje() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, acepta }: { id: number; acepta: boolean }) => acepta ? api.aceptarArbitraje(id) : api.rechazarArbitraje(id),
    onSuccess: (lista) => {
      qc.setQueryData(claves.misArbitrajes, lista)
      void qc.invalidateQueries({ queryKey: claves.miTiendaEventos }) // si aceptó, ya está entre los suyos
    },
  })
}

// -------------------------------------------------------------- mi mesa (S7)

/** Mi mesa en el evento en curso; null si no estoy jugando. */
export function useMiMesa({ enabled = true } = {}) {
  return useQuery({
    queryKey: claves.miMesa,
    queryFn: async ({ signal }) => (await api.miMesa({ signal })) ?? null,
    enabled,
    refetchInterval: (q) => cadaCuantoMiMesa(q.state.data),
    staleTime: 0,
  })
}

/** Salió otra ronda o cambió mi resultado: pide de nuevo el evento, que solo se refresca cada minuto. */
export function useEventoDeMiMesa(mesa: MiMesa) {
  const qc = useQueryClient()
  const { eventoId, partidoId, enJuego, ganadorId } = mesa
  useEffect(() => {
    void qc.invalidateQueries({ queryKey: claves.evento(eventoId) })
  }, [qc, eventoId, partidoId, enJuego, ganadorId])
  return useEvento(eventoId, { enVivo: true })
}

/** Un cambio en mi mesa: la respuesta ya es la mesa nueva. */
function useCambioMesa<V>(cambio: (variables: V) => Promise<MiMesa>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: cambio,
    onSuccess: (mesa) => qc.setQueryData(claves.miMesa, mesa),
  })
}

interface CambioLado { jugadorId: number; cambio: number }

/** Vidas y games: se ven al toque y se mandan de a uno, así se puede tocar rápido. */
function useCambioLado(enviar: (jugadorId: number, cambio: number) => Promise<MiMesa>, aplicar: (mesa: MiMesa, v: CambioLado) => MiMesa) {
  const qc = useQueryClient()
  return useMutation({
    mutationKey: ['lado'],
    scope: { id: 'lado' },
    mutationFn: ({ jugadorId, cambio }: CambioLado) => enviar(jugadorId, cambio),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: claves.miMesa })
      qc.setQueryData<MiMesa | null>(claves.miMesa, (m) => m && aplicar(m, v))
    },
    onSuccess: (mesa) => { if (qc.isMutating({ mutationKey: ['lado'] }) === 1) qc.setQueryData(claves.miMesa, mesa) }, // la última manda
    onError: () => qc.invalidateQueries({ queryKey: claves.miMesa }),
  })
}
const conLado = (m: MiMesa, jugadorId: number, cambio: Partial<LadoMesa>): MiMesa =>
  (jugadorId === m.yo.jugadorId ? { ...m, yo: { ...m.yo, ...cambio } } : { ...m, rival: m.rival && { ...m.rival, ...cambio } })

export const useVidas = () => useCambioLado(api.vidas, (m, { jugadorId, cambio }) => {
  const [lado, otro] = jugadorId === m.yo.jugadorId ? [m.yo, m.rival] : [m.rival, m.yo]
  if (!lado || !otro) return m
  if (lado.vidas + cambio > 0) return conLado(m, jugadorId, { vidas: lado.vidas + cambio })
  return conLado(conLado(m, jugadorId, { vidas: 20 }), otro.jugadorId, { vidas: 20, games: Math.min(m.paraGanar, otro.games + 1) }) // como MesaService
})
export const useGames = () => useCambioLado(api.games, (m, { jugadorId, cambio }) => {
  const lado = jugadorId === m.yo.jugadorId ? m.yo : m.rival
  return lado ? conLado(m, jugadorId, { games: Math.max(0, Math.min(m.paraGanar, lado.games + cambio)) }) : m
})
export const useTurno = () => useCambioMesa((cambio: number) => api.turno(cambio))
export const useReportar = () => useCambioMesa(({ mios, rival }: { mios: number; rival: number }) => api.reportar(mios, rival))
export const useDejarTorneo = () => useCambioMesa(() => api.dejarTorneo())

/** Vidas y reloj de la ronda en juego de un evento (página pública). */
export function useVivo(id: number | undefined, { enabled = true } = {}) {
  const yo = useMiCuenta({ enabled: useSesion()?.rol === 'JUGADOR' }).data?.jugadorId
  return useQuery({
    queryKey: claves.vivo(id ?? 0),
    queryFn: ({ signal }) => api.vivo(id!, { signal }),
    enabled: enabled && id !== undefined,
    refetchInterval: (q) => cadaCuantoVivo(q.state.data?.mesas ?? [], yo),
    staleTime: 0,
  })
}

/** Salió una ronda que el detalle todavía no tiene: lo pide ya, sin esperar el minuto. */
export function useEventoAlSalirRonda({ evento, rondas }: EventoDetalle, vivo: Vivo | undefined) {
  const qc = useQueryClient()
  const falta = !!vivo?.ronda && !rondas.some((r) => r.ronda === vivo.ronda)
  useEffect(() => {
    if (falta) void qc.invalidateQueries({ queryKey: claves.evento(evento.id) })
  }, [qc, falta, evento.id])
}

// ------------------------------------------------- tiendas que se registran solas (B3)

/** Su pedido de tienda; null si nunca pidió. */
export function useMiPedidoTienda({ activo = true } = {}) {
  return useQuery({
    queryKey: claves.miPedidoTienda,
    queryFn: async ({ signal }) => (await api.miPedidoTienda({ signal })) ?? null,
    enabled: activo,
  })
}

/** Pedir la tienda, o corregir el pedido si ya hay uno. */
export function useGuardarPedidoTienda() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ datos, corregir }: { datos: DatosTiendaNueva; corregir: boolean }) =>
      corregir ? api.corregirPedidoTienda(datos) : api.pedirTienda(datos),
    onSuccess: (pedido) => qc.setQueryData(claves.miPedidoTienda, pedido),
  })
}

export function usePedidosTienda() {
  return useQuery({ queryKey: claves.pedidosTienda, queryFn: ({ signal }) => api.pedidosTienda({ signal }) })
}

/** Aprobar o rechazar un pedido: refresca los pedidos y la lista de tiendas. */
export function useResolverPedidoTienda() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, motivo }: { id: number; motivo?: string }) =>
      motivo === undefined ? api.aprobarPedidoTienda(id) : api.rechazarPedidoTienda(id, motivo),
    onSuccess: () => Promise.all([
      qc.invalidateQueries({ queryKey: claves.pedidosTienda }),
      qc.invalidateQueries({ queryKey: claves.todasLasTiendas }),
    ]),
  })
}

/** Pausa o reactiva una tienda que se registró sola. */
export function usePausarTienda() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, pausar }: { id: number; pausar: boolean }) => api.pausarTienda(id, pausar),
    onSuccess: () => qc.invalidateQueries({ queryKey: claves.todasLasTiendas }),
  })
}

/** Las tiendas que se ven (las del torneo y las nuevas, menos las pausadas), para el menú. */
export function useTiendasActivas() {
  return useQuery({ queryKey: claves.tiendasActivas, queryFn: ({ signal }) => api.tiendasActivas({ signal }), staleTime: 10 * 60_000 })
}

/** La página pública de una tienda. */
export function useTienda(id: number | undefined) {
  return useQuery({
    queryKey: claves.tienda(id ?? 0),
    queryFn: ({ signal }) => api.tienda(id!, { signal }),
    enabled: id !== undefined,
  })
}

/** "Mi página": la de la tienda en la que trabaja (solo el dueño). */
export function useMiPagina() {
  return useQuery({ queryKey: claves.miPagina, queryFn: ({ signal }) => api.miPagina({ signal }) })
}

export function useGuardarPagina() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.guardarPagina,
    onSuccess: (tienda) => {
      qc.setQueryData(claves.miPagina, tienda)
      return qc.invalidateQueries({ queryKey: ['tiendas'] })
    },
  })
}

/** El dueño sube el logo de su tienda (Mi página). */
export function useSubirMiLogo() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: api.subirMiLogo,
    onSuccess: (tienda) => {
      qc.setQueryData(claves.miPagina, tienda)
      return qc.invalidateQueries({ queryKey: ['tiendas'] })
    },
  })
}

/** Todas las tiendas (para el admin): las del torneo y las nuevas. */
export function useTodasLasTiendas({ enabled = true } = {}) {
  return useQuery({ queryKey: claves.todasLasTiendas, queryFn: ({ signal }) => api.todasLasTiendas({ signal }), enabled })
}
