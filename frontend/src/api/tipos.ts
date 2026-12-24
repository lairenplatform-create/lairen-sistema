// Tipos de la API del back. Espejan los DTO de Java (backend/src/main/java/com/lairen/torneo/dto).
// Eventos: LocalDate llega como "2026-11-20" y Instant como ISO ("2026-11-20T23:00:00Z").
// BigDecimal llega como número.

export type EstadoEvento = 'PROXIMA' | 'EN_CURSO' | 'TERMINADA'
export type Regla = 'DEALERS' | 'ANTIGUA' | 'CITADEL'
export type ResultadoPartido = 'VICTORIA' | 'DERROTA' | 'EMPATE' | 'BYE' | 'EN_JUEGO'

/** Día sin hora, "AAAA-MM-DD". */
type Dia = string
/** Momento en ISO 8601. */
type Instante = string

export interface JugadorRef {
  id: number
  nombre: string
}

/** Récord: los byes van aparte y los partidos en juego no cuentan. */
export interface Balance {
  victorias: number
  derrotas: number
  empates: number
  byes: number
}

// ---------------------------------------------------------------- tablas

export interface Tienda {
  id: number
  nombre: string
  regla: Regla
  /** Día de la semana en que juega ("Lunes"), o null si no se cargó. */
  diaJuego: string | null
  /** Dirección para llegar, o null si no se cargó. */
  direccion: string | null
}

export interface FilaTabla {
  /** Los empatados comparten posición (1, 2, 2, 4). */
  posicion: number
  jugador: JugadorRef
  eventosJugados: number
  total: number
  /** Desempate; null si no tiene ningún dato. */
  promedioOponente: number | null
  semanas: { numero: number; eventos: PuntosDeFecha[] }[]
}

/** Lo que sumó un jugador en una fecha; puntos y posicion son null si faltó. */
export interface PuntosDeFecha { eventoId: number; puntos: number | null; posicion: number | null; valor: number; descartada: boolean }

/** B19: un Torneo Entretienda, la suma de las ligas que eligió el admin. */
export interface Entretienda {
  id: number
  nombre: string
  creadoEn: Instante
  ligas: { id: number; nombre: string; tiendaId: number; tienda: string }[]
}

/** La tabla general de un Entretienda. */
export interface Tabla {
  /** null si todavía no hay ninguno. */
  entretienda: Entretienda | null
  /** true si puede cambiar (evento en curso o semana abierta). */
  provisoria: boolean
  filas: FilaTabla[]
}

// ---------------------------------------------------------------- eventos

/** Partidas del match (B7): a 1 o al mejor de 3. */
export type MejorDe = 1 | 3

export type TipoEvento = 'TORNEO' | 'COPA' | 'REGIONAL' | 'CLASIFICATORIO' | 'NACIONAL' | 'WINTER_CUP' | 'SUMMER_CUP' | 'REPECHAJE' | 'CONCLAVE'

export interface Evento {
  id: number
  /** Dónde se juega, si no es en la tienda. */
  direccion?: string | null
  tiendaId: number
  tienda: string
  tipo: TipoEvento
  nombre: string
  /** B7: el suizo y el top se juegan a 1 o al mejor de 3. */
  mejorDeSuizo: MejorDe
  mejorDeTop: MejorDe
  /** Texto libre, por ejemplo "Constructed"; null = sin formato. */
  formato: string | null
  /** B8: pide deck list; se carga hasta listaHasta (null = hasta que empieza). */
  pideLista: boolean
  listaHasta: Instante | null
  /** B9: 5 minutos para ver el mazo del rival antes de cada ronda. */
  verMazo: boolean
  dia: Dia | null
  inicio: Instante | null
  estado: EstadoEvento
  /** true mientras los resultados pueden cambiar. */
  provisoria: boolean
  /** Cuántos tienen lugar: solo en el listado y mientras no empezó. */
  anotados?: number | null
  /** Cuántos hay en la lista de espera, igual que anotados. */
  espera?: number | null
  /** La liga de la que es fecha. */
  ligaId?: number | null
  /** Lugares para anotarse (null en los viejos). */
  cupo: number | null
  /** Top cut que eligió la tienda (4, 8, 16 o 32); null = sin top. */
  topCut: number | null
  /** Rondas suizas (se fijan al empezar). */
  rondasSuizas: number | null
}

export interface FiltrosEventos {
  tienda?: number
  estado?: EstadoEvento
  buscar?: string
  /** Solo los próximos más cercanos, para el inicio; `seguidas` son las tiendas (separadas por coma) que van adelante. */
  primeros?: number
  provincia?: string
  seguidas?: string
}

/** Para mostrar una tabla en una lista: solo los primeros puestos y el de ese jugador. */
export interface ResumenTabla {
  primeros?: number
  jugador?: number
}

export interface FilaStanding {
  posicion: number
  jugador: JugadorRef
  puntos: number
  datoOponente: number | null
  record: Balance
  /** B8: los subtipos del mazo, públicos cuando el evento terminó. */
  subtipos: string | null
  /** B11-B12: lo que se llevó, cuando el evento terminó: de la tienda y del juez. */
  premios: string[]
  /** B13: lo descalificó el juez. */
  descalificado: boolean
}

export interface Partido {
  /** null en la mesa de byes. */
  mesa: number | null
  jugadorA: JugadorRef
  /** null si fue bye. */
  jugadorB: JugadorRef | null
  ganadorId: number | null
  /** Desde el lado del jugador A. */
  resultado: ResultadoPartido
  gamesGanador: number | null
  gamesPerdedor: number | null
}

export interface Ronda {
  ronda: number
  /** Cómo se muestra: "1", "2"... o "Top 8", "Final". */
  etiqueta: string
  /** Vacío en las rondas suizas que ya pasaron: se piden al elegirlas (useRonda). */
  partidos: Partido[]
}

export interface EventoDetalle {
  evento: Evento
  rondaActual: number | null
  standing: FilaStanding[]
  rondas: Ronda[]
  /** Premios por rango de puestos que cargó la tienda, de mejor a peor (vacío si no cargó). */
  premios: Premio[]
}

/** El premio de un puesto, en texto libre ("$20.000 en crédito", "3 sobres"...). */
/** B11: un premio del puesto desde al hasta ("Top 8" = 1 a 8). La lista va de mejor a peor. */
export interface Premio {
  id: number
  /** null en uno aparte del juez (un sorteo). */
  desde: number | null
  hasta: number | null
  descripcion: string
  /** B12: lo sumó el juez; es otra lista, que se suma a la de la tienda. */
  delJuez: boolean
  /** En uno aparte, quién lo ganó (null si todavía no se dio). */
  jugador: string | null
}

/** Lo que manda la tienda al guardar su lista. */
export type PremioTienda = { desde: number; hasta: number; descripcion: string }

/** Lo que suma el juez (B12): por rango, o aparte (sin desde) con el jugador que lo ganó. */
export type PremioJuez = { desde: number | null; hasta: number | null; jugadorId: number | null; descripcion: string }

// ------------------------------------------------------------- jugadores

export interface JugadorBusqueda {
  id: number
  nombre: string
  posicionGeneral: number | null
  totalGeneral: number
  /** "CABA, juega en Antigua"; null si no lo cargó o no lo muestra. */
  lugar: string | null
}

interface PorTienda {
  tiendaId: number
  tienda: string
  puntosBrutos: number
  /** Parte de sus puntos brutos hecha en esa tienda (0 a 100); null si no tiene puntos. */
  porcentaje: number | null
}

export interface EventoJugado {
  eventoId: number
  tipo: TipoEvento
  nombre: string
  tiendaId: number
  tienda: string
  dia: Dia | null
  estado: EstadoEvento
  posicion: number
  puntos: number
  record: Balance
  descartadaGeneral: boolean
  /** Cuántos jugaron. */
  jugaron: number
  /** Es fecha de una liga. */
  deLiga: boolean
}

/** Cómo va en una liga que jugó, o en el Entretienda (sin fechas). */
export interface SuLiga {
  nombre: string
  tiendas: string[]
  puntos: number
  posicion: number
  /** La liga cerró y salió primero. */
  ganada: boolean
  desde: Dia | null
  hasta: Dia | null
}

export interface Perfil {
  /** Id del principal: puede no coincidir con el pedido si la cuenta está unida a otra. */
  id: number
  nombre: string
  posicionGeneral: number | null
  totalGeneral: number
  promedioOponente: number | null
  eventosJugados: number
  eventosDisputados: number
  record: Balance
  porcentajeVictorias: number | null
  porTienda: PorTienda[]
  historial: EventoJugado[]
  /** B22: los motivos de sus pases al Nacional (temporada abierta o la siguiente); vacío si no está clasificado. */
  pasesNacional: string[]
  /** B24: lo mismo con el Cónclave de Campeones. */
  pasesConclave: string[]
  /** B24: ganó una Copa y todavía no usó la inscripción gratis a un Clasificatorio. */
  clasificatorioGratis: boolean
  /** B23: su puesto en el último Nacional, solo si quedó entre los 32 primeros. */
  nacional: { eventoId: number; evento: string; posicion: number } | null
  /** La dirección de su foto en el back. */
  foto: string | null
  /** Dónde juega y su tienda de siempre, si los eligió y los muestra. */
  provincia: string | null
  tiendaId: number | null
  /** false si eligió no mostrarlos y el que mira es otro: vienen vacíos. */
  verResultados: boolean
  verRivales: boolean
  /** El año del Nacional al que va su pase, o el de la temporada abierta. */
  temporada: number
  ligas: SuLiga[]
}

/** Alguien que anotó una tienda y no tiene cuenta. */
export interface HistorialSinCuenta {
  jugadorId: number
  nombre: string
  tiendas: string[]
  eventos: number
  desde: Dia | null
  hasta: Dia | null
}

export interface PartidoJugador {
  eventoId: number
  nombre: string
  dia: Dia | null
  tiendaId: number
  tienda: string
  ronda: number
  etiquetaRonda: string
  mesa: number | null
  /** null si fue bye. */
  rival: JugadorRef | null
  resultado: ResultadoPartido
  gamesAFavor: number | null
  gamesEnContra: number | null
}

export interface FiltrosPartidos {
  tienda?: number
  evento?: number
}

export interface LadoCaraACara {
  jugador: JugadorRef
  victorias: number
  posicionGeneral: number | null
  totalGeneral: number
}

export interface CaraACara {
  jugador: LadoCaraACara
  rival: LadoCaraACara
  empates: number
  /** Desde el lado del jugador. */
  partidos: PartidoJugador[]
}

// ----------------------------------------------------------------- admin

/**
 * El modo en el que está la cuenta (B1): una misma persona puede tener varios y elige en cuál está.
 * ADMIN: todo el panel. TIENDA: dueño u organizador de una tienda. JUEZ: arbitra los eventos de una tienda.
 * JUGADOR: su cuenta (sin panel).
 */
export type Rol = 'ADMIN' | 'TIENDA' | 'JUEZ' | 'JUGADOR'

/** Qué hace una persona en el equipo de una tienda. DUENO y ORGANIZADOR entran en modo tienda; JUEZ, en modo juez. */
export type RolTienda = 'DUENO' | 'ORGANIZADOR' | 'JUEZ'

/** Su lugar en el equipo de una tienda. */
export interface Equipo {
  tiendaId: number
  tienda: string
  rol: RolTienda
}

/** Los modos de la cuenta. */
export interface Modos {
  /** Tiene su cuenta de jugador (tiene email). */
  jugador: boolean
  admin: boolean
  /** Los equipos de tienda en los que está, por nombre de tienda. */
  tiendas: Equipo[]
}

export interface LoginRespuesta {
  token: string
  tipo: 'Bearer'
  expiraEn: Instante
  /** Nombre de usuario. */
  usuario: string
  /** Nombre completo, o null. */
  nombre: string | null
  modos: Modos
}

/** GET /api/auth/sesion: los modos de ahora, sin volver a entrar. */
export interface SesionRespuesta {
  usuario: string
  nombre: string | null
  modos: Modos
}

/** Una persona del equipo de una tienda. */
export interface MiembroEquipo {
  /** Su lugar en el equipo (para cambiarle el rol o sacarla). */
  id: number
  usuarioId: number
  username: string
  /** Solo lo ve el dueño. */
  email: string | null
  nombre: string | null
  rol: RolTienda
  /** Si es quien está mirando. */
  yo: boolean
}

/** Una tienda como la ve el admin: las del torneo y las que se registraron solas (B3). */
export interface TiendaDetalle extends Omit<Tienda, 'regla'> {
  /** Solo las del torneo; null en las que se registraron solas. */
  regla: Regla | null
  provincia: string | null
  ciudad: string | null
  instagram: string | null
  /** Pausada por el admin: su equipo no tiene el modo tienda. */
  pausada: boolean
  /** Lo que cuenta la tienda en su página (B4). */
  presentacion: string | null
  /** Cada día que juega con su horario, en orden; vacío si no los cargó (queda diaJuego). */
  horarios: Horario[]
  /** WhatsApp público, si la tienda lo quiere mostrar. */
  whatsapp: string | null
  web: string | null
  /** Versión del logo subido por el admin; null si no tiene. */
  logo: number | null
  /** El lugar de una convención, no una tienda. */
  convencion: boolean
}

/** Un día en que juega la tienda. Horas "HH:mm:ss" como las manda el back. */
export interface Horario {
  dia: string
  desde: string
  hasta: string | null
}

/** Lo que edita el dueño en "Mi página". Horas "HH:mm"; los opcionales pueden ir vacíos. */
export interface DatosPagina {
  nombre: string
  presentacion: string
  horarios: { dia: string; desde: string; hasta: string | null }[]
  direccion: string
  provincia: string
  ciudad: string
  instagram: string
  whatsapp: string
  web: string
}

export type EstadoPedido = 'PENDIENTE' | 'RECHAZADO' | 'APROBADO'

/** Los datos que se mandan al pedir una tienda o al corregir el pedido. */
export interface DatosTiendaNueva {
  nombre: string
  /** De "Lunes" a "Domingo". */
  diasJuego: string[]
  direccion: string
  provincia: string
  ciudad: string
  /** Lo ve solo el admin. */
  whatsapp: string
  instagram: string
  /** Imagen en base64; null si no cargó. */
  logo: string | null
}

/** El pedido de una tienda nueva, como lo ven quien lo hizo y el admin. */
export interface PedidoTienda extends Omit<DatosTiendaNueva, 'ciudad' | 'instagram'> {
  id: number
  ciudad: string | null
  instagram: string | null
  estado: EstadoPedido
  /** Por qué se rechazó (solo si está RECHAZADO). */
  motivo: string | null
  /** La tienda que se creó (solo si está APROBADO). */
  tiendaId: number | null
  /** Usuario, nombre y mail de quien la pidió. */
  usuario: string
  quien: string
  email: string
  creadoEn: string
  cambiadoEn: string
}

/** Una invitación pendiente al equipo de una tienda. */
export interface InvitacionEquipo {
  id: number
  tiendaId: number
  tienda: string
  /** A quién se invitó. */
  username: string
  /** Solo lo ve el dueño. */
  email: string | null
  nombre: string | null
  rol: RolTienda
  /** Quién invitó (nombre o usuario), o null si esa cuenta ya no existe. */
  invitadoPor: string | null
  creadoEn: string
}

/** El equipo de la tienda en la que trabaja, con su propio rol. */
export interface EquipoTienda {
  tiendaId: number
  tienda: string
  miRol: RolTienda
  /** Dueños, organizadores y jueces, en ese orden. */
  miembros: MiembroEquipo[]
  invitaciones: InvitacionEquipo[]
}

/** Invitar a alguien; el usuario es para la cuenta nueva, si no tiene. */
export interface NuevaInvitacion {
  email: string
  username: string
  rol: RolTienda
}

/** Estadísticas de una tienda (cuenta personas: las cuentas unidas van como su principal). */
export interface EstadisticasTienda {
  eventosJugados: number
  jugadoresDistintos: number
  asistenciaPromedio: number
  asistenciaMaxima: number
  /** Del evento más viejo al más nuevo. */
  asistencia: { eventoId: number; nombre: string; dia: Dia | null; jugadores: number; nuevos: number }[]
  /** Los que más eventos jugaron en la tienda (hasta 10). */
  habituales: { jugador: JugadorRef; eventos: number }[]
}

/** Evento como la devuelven los endpoints de admin. */
export interface EventoAdmin {
  id: number
  /** Dónde se juega, si no es en la tienda. */
  direccion: string | null
  /** A qué da pases; null si no da. */
  pasesDestino: DestinoPase | null
  tiendaId: number
  tienda: string
  tipo: TipoEvento
  nombre: string
  /** B7: el suizo y el top se juegan a 1 o al mejor de 3. */
  mejorDeSuizo: MejorDe
  mejorDeTop: MejorDe
  /** Texto libre, por ejemplo "Constructed"; null = sin formato. */
  formato: string | null
  /** B8: pide deck list; se carga hasta listaHasta (null = hasta que empieza). */
  pideLista: boolean
  listaHasta: Instante | null
  /** B9: 5 minutos para ver el mazo del rival antes de cada ronda. */
  verMazo: boolean
  dia: Dia | null
  inicio: Instante | null
  estado: EstadoEvento
  definitiva: boolean
  cargadaPor: string | null
  cupo: number | null
  topCut: number | null
  rondasSuizas: number | null
  /** El corte que se jugó (puede ser menor que topCut). */
  corte: number | null
  /** false: guardado sin abrir la inscripción; los jugadores no lo ven. */
  publicado: boolean
}

/** Un evento en la lista de la tienda, con cómo viene. */
export interface EventoDeTienda extends EventoAdmin {
  anotados: number
  /** La que se juega: "2", o "Cuartos" en el corte. */
  ronda: string | null
  jugaron: number | null
  campeon: string | null
}

export interface JugadorAdmin {
  id: number
  nombre: string
  unidoAId: number | null
}

/** Un evento que jugó alguien y cómo salió. */
export interface Jugado {
  eventoId: number
  evento: string
  dia: Dia | null
  puesto: number
}

/** Un pedido para sumar un historial, como lo ve el admin. */
export interface HistorialPedido {
  id: number
  nombre: string
  username: string
  email: string | null
  jugadorId: number
  registro: HistorialSinCuenta
  quiere: Jugado[]
  tiene: Jugado[]
  /** El evento que jugaron los dos: no pueden ser la misma persona. */
  choque: string | null
  cuentaCreadaEn: string
  creadoEn: string
}

/** Una cuenta de jugador, como la ve el admin en la lista. */
export interface CuentaJugador {
  jugadorId: number
  nombre: string
  username: string
  email: string | null
  sanciones: number
}

export interface CuentaJugadorDetalle extends Omit<CuentaJugador, 'sanciones'> {
  creadoEn: string
  sanciones: { id: number; texto: string; motivo: string; evento: string; ronda: number | null; dia: Dia | null }[]
  jugados: Jugado[]
  sumados: HistorialSinCuenta[]
}

/** Una liga que espera la aprobación del admin, con quién la pidió (null si borró su cuenta). */
export interface LigaPedida extends Liga {
  usuario: string | null
  email: string | null
  creadaEn: string
}

/** Alguien del equipo de una tienda, para el admin. */
export interface MiembroDeTienda {
  id: number
  username: string
  email: string | null
  rol: RolTienda
  tiendaId: number
  tienda: string
}


/** Error con formato ProblemDetail (RFC 9457). */
export interface ProblemDetail {
  type?: string
  title?: string
  status?: number
  detail?: string
  instance?: string
  /** Errores por campo cuando falla la validación (400). */
  errores?: Record<string, string>
  /** Código de algunos errores, por ejemplo EMAIL_SIN_CONFIRMAR (403 del login). */
  codigo?: string
  /** Con EMAIL_SIN_CONFIRMAR: el email de la cuenta. */
  email?: string
}

// ------------------------------------------------------------ cuenta de jugador

export interface NuevaCuenta {
  nombre: string
  username: string
  email: string
  password: string
  /** Dónde juega; vacío si no lo dijo. */
  provincia: string
}

/** La cuenta del jugador logueado. */
export interface Cuenta {
  id: number
  username: string
  nombre: string
  email: string
  /** Su jugador de las tablas (para ir a su perfil). */
  jugadorId: number | null
  /** Puede entrar con Google. */
  conGoogle: boolean
  /** Puede entrar con contraseña (una cuenta creada con Google no tiene hasta que elige una). */
  tieneClave: boolean
  /** El email al que pidió cambiar y todavía no confirmó. */
  emailNuevo: string | null
  provincia: string | null
  /** Su tienda de siempre. */
  tiendaId: number | null
  /** La dirección de su foto en el back. */
  foto: string | null
  privacidad: Privacidad
}

/** Qué ven los demás en su perfil. */
export interface Privacidad {
  resultados: boolean
  rivales: boolean
  lugar: boolean
}

export interface MisDatos {
  nombre: string
  username: string
  email: string
  /** Hace falta solo si cambia el email. */
  clave: string
  provincia: string
  tiendaId: number | null
}

/** La primera vez con Google: falta elegir nombre y usuario. */
export interface RegistroGoogle {
  /** Para completar la cuenta; vence en 15 minutos. */
  permiso: string
  email: string
  nombreSugerido: string | null
}

/** Entrar con Google: la sesión, o el registro pendiente si es la primera vez. */
export interface RespuestaGoogle {
  sesion: LoginRespuesta | null
  registro: RegistroGoogle | null
}

// ------------------------------------------------------------ inscripción (S5)

/** Evento nuevo o cambios: inicio en hora de Argentina, "2026-12-20T19:00". */
export interface DatosEvento {
  nombre: string
  inicio: string
  cupo: number
  /** null = sin top */
  topCut: number | null
  mejorDeSuizo: MejorDe
  mejorDeTop: MejorDe
  formato: string
  pideLista: boolean
  /** Hora de Argentina, "2026-12-19T23:59"; null = hasta que empieza. */
  listaHasta: string | null
  verMazo: boolean
  publicado: boolean
}

/** Lo que el admin suma a un evento: quién lo organiza, dónde, los jueces (cuentas) y los pases. */
export interface DatosDelAdmin {
  tiendaId: number
  /** null = en la tienda */
  direccion: string | null
  tipo: TipoEvento
  jueces: number[]
  /** destino null = no da pases; extra = los que se suman a los del reglamento */
  pases: { destino: DestinoPase | null; extra: number; motivo: string | null }
}

/** Un evento sin terminar, de cualquier tienda, como lo ve el admin. */
export interface EventoDelAdmin extends EventoAdmin {
  anotados: number
  /** La que se juega: "2", o "Cuartos" en el corte. */
  ronda: string | null
  ligaId: number | null
  pasesExtra: number
  pasesMotivo: string | null
  /** Los pases que da hoy, con los de más. */
  cupos: number
  jueces: JuezEvento[]
}

export interface InscripcionTienda {
  id: number
  jugadorId: number
  nombre: string
  /** Se anotó solo con su cuenta (false: lo agregó la tienda). */
  conCuenta: boolean
  presente: boolean
  /** Lugar en la lista de espera (1 = el próximo); null si tiene lugar. */
  lugarEspera: number | null
  anotadoEn: Instante
  /** B8: la que cargó; el juez la ve siempre. */
  deckList: string | null
  /** Por qué no paga la inscripción ("ganó la Copa Guarida"); null si paga. */
  gratis: string | null
}

export interface InscripcionesTienda {
  evento: EventoAdmin
  /** Se puede anotar, bajar y marcar presentes (el evento no empezó). */
  abierta: boolean
  presentes: number
  anotados: InscripcionTienda[]
  espera: InscripcionTienda[]
  /** Los que asignó el admin. */
  jueces: JuezEvento[]
}

/** Si el email ya tiene cuenta se suma esa; si no, queda una por terminar y le llega un mail. */
export interface AgregarJugador { email: string; username: string }

/** Quién va a un evento (público). */
export interface Inscriptos {
  cupo: number | null
  abierta: boolean
  anotados: JugadorRef[]
  espera: JugadorRef[]
}

/** Un evento a la que estoy anotado. */
export interface MiInscripcion {
  evento: Evento
  /** Mi lugar en la espera; null si tengo lugar. */
  lugarEspera: number | null
  /** La deck list que cargué (B8). */
  deckList: string | null
}

// ------------------------------------------------------------ rondas (S6)

/** Qué toca en el evento. */
type SiguientePaso = 'GENERAR' | 'BORRADOR' | 'ESPERANDO_RESULTADOS' | 'TERMINAR' | 'TERMINADA'

/** Una mesa: b null = bye; ganadorId null y enJuego false = empate. */
export interface MesaRonda {
  mesa: number | null
  a: JugadorRef
  b: JugadorRef | null
  ganadorId: number | null
  enJuego: boolean
  /** null en el borrador. */
  partidoId: number | null
  /** Games de A y de B: los del resultado, o los que llevan en vivo. */
  gamesA: number | null
  gamesB: number | null
  /** Quién reportó: el nombre del jugador o "el juez". */
  reportadoPor: string | null
}

/** El reloj de la ronda: 35 min de partida y después 10 min o 6 turnos de tiempo adicional. */
export interface Reloj {
  ronda: number
  inicio: string
  /** null en el top: sin tiempo límite, el reloj cuenta para arriba. */
  finPartida: string | null
  finAdicional: string | null
  /** B9: fin de los 5 minutos para ver el mazo del rival; null si el evento no los tiene. */
  finMazo: string | null
  /** Hora del servidor, para corregir si el reloj del celular está corrido. */
  ahora: string
  /** Desde cuándo está en pausa; null si corre. */
  pausa: string | null
}

/** Un jugador en la mesa en vivo. */
export interface LadoMesa {
  jugadorId: number
  nombre: string
  vidas: number
  games: number
}

/** "Mi mesa" del jugador en el evento en curso. */
/** B13: una sanción del juez. */
export type TipoSancion = 'ADVERTENCIA' | 'PIERDE_PARTIDA' | 'DESCALIFICACION'
export interface Sancion {
  id: number
  inscripcionId: number
  jugador: string
  tipo: TipoSancion
  texto: string
  motivo: string
  /** La que se jugaba; null en las advertencias viejas. */
  ronda: number | null
}

export interface MiMesa {
  eventoId: number
  tienda: string
  ronda: number
  etiqueta: string
  mesa: number | null
  partidoId: number
  yo: LadoMesa
  /** null = bye. */
  rival: LadoMesa | null
  rivalConCuenta: boolean
  enJuego: boolean
  ganadorId: number | null
  gamesGanador: number | null
  gamesPerdedor: number | null
  reportadoPor: string | null
  turnoAdicional: number | null
  reloj: Reloj | null
  /** En el top cut no puede haber empate. */
  corte: boolean
  puedeDrop: boolean
  drop: boolean
  /** Games que gana el match: 1 si se juega a 1, 2 al mejor de 3. */
  paraGanar: number
  /** B8: la deck list del rival, si el evento la pide. */
  listaRival: string | null
  /** B13: las sanciones que me pusieron en este evento. */
  sanciones: Sancion[]
}

export interface MesaVivo {
  mesa: number | null
  a: LadoMesa
  b: LadoMesa | null
  enJuego: boolean
  ganadorId: number | null
  gamesGanador: number | null
  gamesPerdedor: number | null
  turnoAdicional: number | null
}

/** La ronda en juego con vidas y reloj (se pregunta cada 10 segundos, o 30 si se mira de afuera). */
export interface Vivo {
  eventoId: number
  ronda: number | null
  etiqueta: string | null
  reloj: Reloj | null
  mesas: MesaVivo[]
}

export interface RondaPanel {
  ronda: number
  etiqueta: string
  mesas: MesaRonda[]
}

interface JugadorRonda {
  inscripcionId: number
  jugadorId: number
  nombre: string
  posicion: number
  puntos: number
  victorias: number
  derrotas: number
  empates: number
  omw: number
  /** Dejó después de esa ronda; null si sigue. */
  dropEnRonda: number | null
}

export interface Rondas {
  evento: EventoAdmin
  siguiente: SiguientePaso
  /** "Ronda 2", "Semifinal"... cuando siguiente es GENERAR. */
  etiquetaSiguiente: string | null
  aviso: string | null
  rondasSuizasJugadas: number
  rondas: RondaPanel[]
  borrador: (RondaPanel & { repetidas: string[] }) | null
  jugadores: JugadorRonda[]
  /** El reloj de la última ronda publicada, si el juez ya lo largó. */
  reloj: Reloj | null
  /** B13: las sanciones del evento. */
  sanciones: Sancion[]
}

/** B15: un juez que el admin asignó a un evento (para el admin y para el propio juez). */
export interface JuezEvento {
  id: number
  eventoId: number
  evento: string | null
  tienda: string
  direccion: string | null
  inicio: string
  usuarioId: number
  juez: string
  aceptado: boolean
}

/** B16: las reglas de una liga; 0 = esa regla no se usa (salvo los puntos por partida). */
export interface ReglasLiga {
  victoria: number
  empate: number
  derrota: number
  /** Cuántas peores fechas no cuentan. */
  descartes: number
  /** Puntos por jugar la fecha. */
  asistencia: number
  /** Puntos extra para el primero de cada fecha. */
  extraGanador: number
}

/** B16: la liga de una tienda; sus fechas son torneos de la tienda. */
export interface Liga {
  id: number
  tiendaId: number
  tienda: string
  nombre: string
  reglas: ReglasLiga
  /** Desde que una fecha empezó: las reglas ya no se cambian. */
  arrancada: boolean
  /** `anotados` cuenta solo las que no empezaron. */
  fechas: { id: number; nombre: string; inicio: Instante | null; estado: EstadoEvento; publicado: boolean; cupo: number | null; anotados: number }[]
  /** B17: oficial = 8 fechas. Las oficiales y las que dan pase al Nacional las aprueba el admin. */
  oficial: boolean
  paseNacional: boolean
  /** Solo las aprobadas se ven en público; una rechazada trae el motivo. */
  estado: EstadoPedido
  motivoRechazo: string | null
  /** Cerrada, manda la tabla final guardada hasta que la tienda la reabra. */
  cerrada: boolean
  /** B20: el evento del repechaje, si se armó con evento. */
  repechajeId: number | null
  repechajeInicio: Instante | null
  /** B20: cerrada con pase y la tienda todavía no armó el repechaje. */
  repechajePendiente: boolean
  descripcion: string | null
  formato: string
  cada: CadaCuanto
  cupo: number
  mejorDe: 1 | 3
  pideLista: boolean
  /** Reglas escritas por la tienda. */
  propias: string[]
  premios: PremioTienda[]
}

export type CadaCuanto = 'SEMANA' | 'DOS_SEMANAS' | 'MES'

/** Una liga en la lista de la tienda, con quién va primero (o la ganó) y cuántos la jugaron. */
export interface LigaDeTienda extends Liga {
  primero: string | null
  jugadores: number
}

/** B22: de dónde salió un pase al Nacional. */
export type OrigenPase = 'LIGA' | 'REPECHAJE' | 'EVENTO' | 'EXTRA' | 'NACIONAL'

/** B24: a dónde lleva un pase; CLASIFICATORIO es la inscripción gratis que da una Copa. */
export type DestinoPase = 'NACIONAL' | 'CONCLAVE' | 'CLASIFICATORIO'

/** B23: la temporada 2027 cuenta para el Nacional 2027; la abierta suma pases ahora. */
export interface Temporada {
  anio: number
  abierta: boolean
}

/** B22: un pase al Nacional en la lista pública. */
export interface Clasificado {
  jugadorId: number
  jugador: string
  origen: OrigenPase
  motivo: string
  creadoEn: Instante | null
}

/** B21: los pases al Nacional de un regional o una Winter/Summer Cup terminados, que confirma el admin. */
export interface PasesEvento {
  eventoId: number
  evento: string
  tienda: string
  tipo: TipoEvento
  /** Los que jugaron: definen cuántos pases da un regional. */
  jugaron: number
  cupos: number
  /** En el orden final, sin los que ya tienen pase ni los descalificados (cascada). */
  propuestos: { posicion: number; jugadorId: number; nombre: string }[]
  confirmados: boolean
  /** B23: el Nacional para el que cuentan (el Nacional da pases al siguiente). */
  temporada: number
  destino: DestinoPase
  /** Quedaron más arriba pero ya tenían pase, así que fue al siguiente. */
  yaTenian: string[]
}

/** B20: qué pasó al armar el repechaje; sin evento si quedaba uno solo o nadie sin pase. */
export interface Repechaje {
  eventoId: number | null
  mensaje: string
}

/** B18: una fila de la tabla final guardada al cerrar la liga. */
export interface FinalLiga {
  posicion: number
  jugadorId: number | null
  nombre: string
  total: number
  fechasJugadas: number
  clasificado: boolean
}

export interface FilaLiga {
  posicion: number
  jugadorId: number
  nombre: string
  eventosJugados: number
  /** Con los ajustes ya sumados. */
  total: number
  eventos: PuntosDeFecha[]
}

export interface AjusteLiga {
  id: number
  jugadorId: number
  jugador: string
  puntos: number
  motivo: string
}

export interface TablaLiga {
  liga: Liga
  filas: FilaLiga[]
  ajustes: AjusteLiga[]
  /** Cerrada: la tabla final, que manda sobre las filas. */
  finales: FinalLiga[]
}

/** Lo que se manda al crear o editar una liga. `fechas` null: quedan los días que tiene. */
export type DatosLiga = Pick<Liga, 'nombre' | 'oficial' | 'paseNacional' | 'descripcion' | 'formato' | 'cada' | 'cupo' | 'mejorDe' | 'pideLista' | 'propias' | 'premios'>
  & { fechas: string[] | null } & ReglasLiga
