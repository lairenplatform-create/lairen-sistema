package com.lairen.torneo.service;

import com.lairen.torneo.dto.AgregarJugadorRequest;
import com.lairen.torneo.dto.CrearEspecialRequest;
import com.lairen.torneo.dto.CrearTorneoRequest;
import com.lairen.torneo.dto.DatosDelEvento;
import com.lairen.torneo.dto.EditarEventoRequest;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.InscripcionTiendaResponse;
import com.lairen.torneo.dto.InscripcionesTiendaResponse;
import com.lairen.torneo.dto.JuezEventoResponse;
import com.lairen.torneo.dto.MiInscripcionResponse;
import com.lairen.torneo.dto.UsuarioDelEmailResponse;
import com.lairen.torneo.dto.publico.EventoPublicaResponse;
import com.lairen.torneo.dto.publico.InscriptosResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.Mail;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.JuezEventoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.security.LimitadorPorClave;
import com.lairen.torneo.suizo.Corte;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * S5: la tienda crea su evento (día y hora, cupo) y la gente se anota. Si el cupo
 * está lleno queda en espera; cuando se libera un lugar sube el primero de la espera y le llega un
 * mail. Hasta que la tienda empieza el evento se puede anotar, bajar y marcar presentes; al empezar,
 * los que no están presentes no juegan.
 *
 * Toda operación que cambia la lista bloquea la fila del evento: dos personas que se anotan a la
 * vez en el último lugar no pueden quedar las dos adentro.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class InscripcionService {

    /** Los eventos se cargan en hora de Argentina. */
    public static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    private static final Duration CADA_AVISO = Duration.ofHours(1);

    private final LimitadorPorClave avisosDeMazo = new LimitadorPorClave(1, CADA_AVISO);
    private final EventoRepository eventos;
    private final TiendaRepository tiendas;
    private final InscripcionRepository inscripciones;
    private final CuentaService cuentas;
    private final JuezEventoRepository jueces;
    private final UsuarioRepository usuarios;
    private final PanelTiendaService panel;
    private final PaseService pases;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ tienda: el evento

    /** Un torneo propio (B6): lo puede crear cualquier tienda, juegue o no el Entretienda. */
    public EventoResponse crearTorneo(Long usuarioId, Long tiendaId, CrearTorneoRequest pedido) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS);
        return crearEvento(new Evento(tienda, TipoEvento.TORNEO, pedido.nombre(), usuarios.referencia(usuarioId)), pedido);
    }

    /** Un especial (Copa, Regional, ...): solo el admin, en cualquier tienda que no esté pausada. */
    public EventoResponse crearEspecial(Long adminId, CrearEspecialRequest pedido) {
        if (!pedido.tipo().especial()) {
            throw new DatoInvalidoException("El admin crea solo especiales: Copa, Regional, Clasificatorio, Nacional, "
                    + "Winter Cup o Summer Cup.");
        }
        if ((pedido.tiendaId() == null) == (pedido.convencion() == null)) {
            throw new DatoInvalidoException("Elegí una tienda o poné los datos de la convención.");
        }
        Tienda tienda = pedido.tiendaId() == null ? lugar(pedido.convencion()) : tiendas.buscarPorId(pedido.tiendaId())
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + pedido.tiendaId()));
        if (tienda.isPausada()) {
            throw new DatoInvalidoException(tienda.getNombre() + " está pausada: reactivala antes de armarle un evento.");
        }
        return crearEvento(new Evento(tienda, pedido.tipo(), pedido.nombre(), usuarios.referencia(adminId)), pedido);
    }

    /** El lugar de la convención: el mismo si ya se jugó ahí otro evento (con la dirección nueva, si la cambiaron). */
    private Tienda lugar(CrearEspecialRequest.Convencion convencion) {
        String nombre = convencion.nombre().strip();
        String direccion = convencion.direccion() == null || convencion.direccion().isBlank() ? null : convencion.direccion().strip();
        Tienda lugar = tiendas.buscarPorNombre(nombre).orElseGet(() -> tiendas.guardar(Tienda.convencion(nombre, direccion)));
        if (!lugar.isConvencion()) {
            throw new DatoInvalidoException("Ya hay una tienda que se llama " + nombre + ": elegila de la lista o cambiá el nombre.");
        }
        return lugar;
    }

    /** B20: el repechaje de una liga, con sus jugadores ya anotados (sin presente: lo marca la tienda el día). */
    Evento crearRepechaje(Liga liga, List<Jugador> juegan, LocalDateTime inicio, Long usuarioId) {
        Usuario quien = usuarios.referencia(usuarioId);
        Evento evento = new Evento(liga.getTienda(), TipoEvento.REPECHAJE, "Repechaje " + liga.getNombre(), quien);
        fecha(evento, inicio);
        evento.setCupo(juegan.size());
        evento.setTopCut(Corte.llave(juegan.size()));
        eventos.guardar(evento);
        juegan.stream().map(j -> inscripciones.guardar(new Inscripcion(evento, j, null, quien, false)))
                .forEach(i -> avisar(i, cuenta -> correos.repechaje(cuenta, evento)));
        log.info("{} armó {} con {} jugadores", liga.getTienda().getNombre(), evento.getNombre(), juegan.size());
        return evento;
    }

    /** Una fecha de la liga, con sus datos y la inscripción sin abrir. El nombre se lo pone la liga. */
    Evento crearFecha(Liga liga, LocalDateTime inicio, Long usuarioId) {
        Evento evento = new Evento(liga.getTienda(), TipoEvento.TORNEO, liga.getNombre() + ", fecha 0", usuarios.referencia(usuarioId));
        evento.setPublicado(false);
        evento.setLiga(liga);
        fecha(evento, inicio);
        eventos.guardar(evento);
        comoLaLiga(evento);
        return evento;
    }

    /** Lugares, formato y mazo de la liga. No deja afuera a nadie que ya esté anotado. */
    void comoLaLiga(Evento evento) {
        Liga liga = evento.getLiga();
        evento.setCupo((int) Math.max(liga.getCupo(), inscripciones.contarAnotados(evento.getId())));
        evento.setMejorDeSuizo(liga.getMejorDe());
        evento.setMejorDeTop(liga.getMejorDe());
        evento.setFormato(liga.getFormato());
        evento.setPideLista(liga.isPideLista());
        evento.setVerMazo(liga.isPideLista());
        evento.setListaHasta(liga.isPideLista() ? evento.getListaHasta() : null);
        completarConEspera(evento);
    }

    /** Cambia el día y la hora, y les avisa a los anotados. */
    void cambiarFecha(Evento evento, LocalDateTime inicio) {
        Instant antes = evento.getInicio();
        Instant cuando = inicio.atZone(ZONA).toInstant();
        if (cuando.equals(antes)) {
            return;
        }
        fecha(evento, inicio);
        if (evento.getListaHasta() != null && evento.getListaHasta().isAfter(cuando)) {
            evento.setListaHasta(null);
        }
        avisarATodos(evento, cuenta -> correos.cambioDeFecha(cuenta, evento));
    }

    /** Abre la inscripción. Si es fecha de una liga, primero la tiene que aprobar el admin. */
    void publicar(Evento evento) {
        if (!evento.isPublicado() && evento.getLiga() != null && !evento.getLiga().aprobada()) {
            throw new DatoInvalidoException("La inscripción se abre cuando un admin apruebe la liga.");
        }
        evento.setPublicado(true);
    }

    /** No se juega: se borra y les avisa a los anotados. */
    void cancelar(Evento evento) {
        avisarATodos(evento, cuenta -> correos.eventoCancelado(cuenta, evento));
        eventos.borrar(evento);
    }

    private void avisarATodos(Evento evento, Function<Usuario, Mail> mail) {
        inscripciones.listarDeEvento(evento.getId()).forEach(i -> avisar(i, mail));
    }

    private void avisar(Inscripcion inscripcion, Function<Usuario, Mail> mail) {
        conMail(inscripcion).ifPresent(cuenta -> publicador.publishEvent(new MailPendiente(mail.apply(cuenta))));
    }

    private EventoResponse crearEvento(Evento evento, DatosDelEvento pedido) {
        programar(evento, pedido);
        eventos.guardar(evento);
        log.info("{} creó {} ({} lugares, top {})", evento.getTienda().getNombre(), evento.getNombre(), pedido.cupo(),
                pedido.topCut());
        return EventoResponse.paraTienda(evento);
    }

    /** Cambiar día, hora o cupo antes de empezar. Si sube el cupo, sube gente de la espera; si cambia la fecha, avisa (B27). */
    public EventoResponse editar(Long usuarioId, long eventoId, EditarEventoRequest pedido) {
        Evento evento = abiertaDeLaTienda(usuarioId, eventoId, Tarea.EVENTOS);
        long anotados = inscripciones.contarAnotados(eventoId);
        if (pedido.cupo() < anotados) {
            throw new DatoInvalidoException("Ya hay " + anotados + " anotados: el cupo no puede ser menor. "
                    + "Si hace falta, sacá a alguien de la lista primero.");
        }
        Instant antes = evento.getInicio();
        if (evento.getTipo() == TipoEvento.REPECHAJE) {
            fecha(evento, pedido.inicio()); // B20: del repechaje la tienda solo cambia el día
        } else {
            if (pedido.nombre() != null && !pedido.nombre().isBlank()) {
                evento.setNombre(pedido.nombre().strip());
            }
            programar(evento, pedido);
        }
        if (!evento.getInicio().equals(antes)) {
            avisarATodos(evento, cuenta -> correos.cambioDeFecha(cuenta, evento));
        }
        completarConEspera(evento);
        return EventoResponse.paraTienda(evento);
    }

    private void programar(Evento evento, DatosDelEvento pedido) {
        boolean yaPublicado = evento.getId() != null && evento.isPublicado(); // no se vuelve atrás: puede haber anotados
        evento.setPublicado(yaPublicado);
        if (!Boolean.FALSE.equals(pedido.publicado())) {
            publicar(evento);
        }
        Instant cuando = fecha(evento, pedido.inicio());
        evento.setCupo(pedido.cupo());
        evento.setTopCut(pedido.topCut());
        evento.setMejorDeSuizo(mejorDe(pedido.mejorDeSuizo()));
        evento.setMejorDeTop(mejorDe(pedido.mejorDeTop()));
        evento.setFormato(pedido.formato() == null || pedido.formato().isBlank() ? null : pedido.formato().strip());
        evento.setPideLista(Boolean.TRUE.equals(pedido.pideLista()));
        Instant hasta = evento.isPideLista() && pedido.listaHasta() != null ? pedido.listaHasta().atZone(ZONA).toInstant() : null;
        if (hasta != null && hasta.isAfter(cuando)) {
            throw new DatoInvalidoException("Las listas se cargan antes de que empiece el evento.");
        }
        evento.setListaHasta(hasta);
        evento.setVerMazo(evento.isPideLista() && Boolean.TRUE.equals(pedido.verMazo()));
    }

    private static Instant fecha(Evento evento, LocalDateTime inicio) {
        Instant cuando = inicio.atZone(ZONA).toInstant();
        if (cuando.isBefore(Instant.now().minusSeconds(3600))) {
            throw new DatoInvalidoException("El evento tiene que ser de hoy en adelante.");
        }
        evento.setInicio(cuando);
        evento.setDia(inicio.toLocalDate());
        return cuando;
    }

    /** A 1 salvo que el evento diga otra cosa (regla de Lairen); solo 1 o 3. */
    static int mejorDe(Integer partidas) {
        if (partidas == null) {
            return 1;
        }
        if (partidas != 1 && partidas != 3) {
            throw new DatoInvalidoException("Se juega a 1 o al mejor de 3.");
        }
        return partidas;
    }

    /** Cierra la inscripción: desde acá juegan solo los presentes (S6 arma las rondas). */
    public EventoResponse empezar(Long usuarioId, long eventoId) {
        Evento evento = abiertaDeLaTienda(usuarioId, eventoId, Tarea.EL_DIA);
        long presentes = inscripciones.listarDeEvento(eventoId).stream().filter(Inscripcion::isPresente).count();
        boolean repechaje = evento.getTipo() == TipoEvento.REPECHAJE; // B20: sin suizo, directo a la llave
        int minimo = repechaje ? 2 : 4;
        if (presentes < minimo) {
            throw new DatoInvalidoException("Hacen falta " + minimo + " jugadores presentes para empezar.");
        }
        publicar(evento);
        evento.setEstado(EstadoEvento.EN_CURSO);
        evento.setRondasSuizas(repechaje ? 0 : com.lairen.torneo.suizo.Emparejador.rondasPropuestas((int) presentes));
        log.info("{} empezó {} con {} presentes", evento.getTienda().getNombre(), evento.getNombre(), presentes);
        return EventoResponse.paraTienda(evento);
    }

    // ------------------------------------------------------------------ tienda: la lista

    @Transactional(readOnly = true)
    public InscripcionesTiendaResponse lista(Long usuarioId, long eventoId) {
        Evento evento = panel.propio(usuarioId, eventoId, Tarea.EL_DIA);
        List<Inscripcion> todas = inscripciones.listarDeEvento(eventoId);
        Map<Long, String> gratis = pases.conInscripcionGratis(evento);
        List<InscripcionTiendaResponse> anotados = new ArrayList<>();
        List<InscripcionTiendaResponse> espera = new ArrayList<>();
        for (Inscripcion i : todas) {
            if (i.isEnEspera()) {
                espera.add(InscripcionTiendaResponse.de(i, espera.size() + 1, gratis.get(i.getJugador().principal().getId())));
            } else {
                anotados.add(InscripcionTiendaResponse.de(i, null, gratis.get(i.getJugador().principal().getId())));
            }
        }
        int presentes = (int) todas.stream().filter(Inscripcion::isPresente).count();
        return new InscripcionesTiendaResponse(EventoResponse.paraTienda(evento), evento.inscripcionAbierta(),
                presentes, anotados, espera, jueces.listarDeEvento(eventoId).stream().map(JuezEventoResponse::de).toList());
    }

    /** El usuario de la cuenta con ese email, para completarlo al sumar a alguien. */
    @Transactional(readOnly = true)
    public UsuarioDelEmailResponse usuarioDe(Long usuarioId, long eventoId, String email) {
        panel.propio(usuarioId, eventoId, Tarea.EL_DIA);
        return new UsuarioDelEmailResponse(usuarios.buscarPorEmail(CuentaService.normalizarEmail(email)).map(Usuario::getUsername).orElse(null));
    }

    /** La tienda o el juez suma a alguien por su email; si no tiene cuenta, queda anotado y le llega un mail para terminarla. */
    public InscripcionesTiendaResponse agregar(Long usuarioId, long eventoId, AgregarJugadorRequest pedido) {
        Evento evento = sinRepechaje(abiertaDeLaTienda(usuarioId, eventoId, Tarea.EL_DIA));
        Usuario cuenta = cuentas.paraSumar(pedido.email(), pedido.username());
        cuentas.mandarTerminar(cuenta, codigo -> correos.sumadoAUnEvento(cuenta, evento, codigo));
        Jugador jugador = cuenta.getJugador().principal();
        if (inscripciones.buscar(eventoId, jugador.getId()).isPresent()) {
            throw new DatoInvalidoException(jugador.getNombre() + " ya está en la lista.");
        }
        inscripciones.guardar(new Inscripcion(evento, jugador, null, usuarios.referencia(usuarioId), lleno(evento)));
        return lista(usuarioId, eventoId);
    }

    /** Saca a alguien de la lista; si tenía lugar, sube el primero de la espera. */
    public InscripcionesTiendaResponse sacar(Long usuarioId, long eventoId, long inscripcionId) {
        Evento evento = abiertaDeLaTienda(usuarioId, eventoId, Tarea.EL_DIA);
        Inscripcion inscripcion = delEvento(evento, inscripcionId);
        quitar(evento, inscripcion);
        return lista(usuarioId, eventoId);
    }

    public InscripcionesTiendaResponse presente(Long usuarioId, long eventoId, long inscripcionId, boolean presente) {
        Evento evento = abiertaDeLaTienda(usuarioId, eventoId, Tarea.EL_DIA);
        Inscripcion inscripcion = delEvento(evento, inscripcionId);
        if (inscripcion.isEnEspera() && presente) {
            throw new DatoInvalidoException(inscripcion.getJugador().getNombre()
                    + " está en la lista de espera. Subí el cupo o sacá a alguien para que tenga lugar.");
        }
        inscripcion.setPresente(presente);
        return lista(usuarioId, eventoId);
    }

    /** "Todos presentes": marca a todos los que tienen lugar. */
    public InscripcionesTiendaResponse todosPresentes(Long usuarioId, long eventoId) {
        abiertaDeLaTienda(usuarioId, eventoId, Tarea.EL_DIA);
        inscripciones.listarDeEvento(eventoId).stream().filter(i -> !i.isEnEspera()).forEach(i -> i.setPresente(true));
        return lista(usuarioId, eventoId);
    }

    /** Les recuerda por mail a los anotados que no mandaron el mazo. Una vez por hora. */
    public void avisarSinMazo(Long usuarioId, long eventoId) {
        Evento evento = abiertaDeLaTienda(usuarioId, eventoId, Tarea.EL_DIA);
        if (!evento.isPideLista()) {
            throw new DatoInvalidoException("Este evento no pide el mazo.");
        }
        if (evento.getListaHasta() != null && evento.getListaHasta().isBefore(Instant.now())) {
            throw new DatoInvalidoException("Ya se cerró el plazo para mandar el mazo.");
        }
        if (!avisosDeMazo.consumir(String.valueOf(eventoId))) {
            throw new DemasiadosIntentosException("Ya les avisaste hace un rato. Probá más tarde.", CADA_AVISO);
        }
        inscripciones.listarDeEvento(eventoId).stream().filter(i -> !i.isEnEspera() && i.getDeckList() == null)
                .forEach(i -> avisar(i, cuenta -> correos.faltaElMazo(cuenta, evento)));
    }

    // ------------------------------------------------------------------ jugador

    /** El jugador se anota con su cuenta. Devuelve su lugar en la espera (null si entró). */
    public MiInscripcionResponse anotarme(Long usuarioId, long eventoId) {
        Usuario usuario = cuenta(usuarioId);
        Evento evento = sinRepechaje(abierto(eventoId));
        Jugador jugador = usuario.getJugador().principal();
        if (inscripciones.buscar(eventoId, jugador.getId()).isPresent()) {
            throw new DatoInvalidoException("Ya estás anotado en este evento.");
        }
        Inscripcion nueva = inscripciones.guardar(new Inscripcion(evento, jugador, usuario, null, lleno(evento)));
        return new MiInscripcionResponse(EventoPublicaResponse.de(evento), lugarEnEspera(nueva), null);
    }

    /** El jugador se baja; si tenía lugar, sube el primero de la espera. */
    public void bajarme(Long usuarioId, long eventoId) {
        Usuario usuario = cuenta(usuarioId);
        Evento evento = abierto(eventoId);
        Inscripcion inscripcion = inscripciones.buscar(eventoId, usuario.getJugador().principal().getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás anotado en este evento."));
        quitar(evento, inscripcion);
    }

    @Transactional(readOnly = true)
    public List<MiInscripcionResponse> misInscripciones(Long usuarioId) {
        Usuario usuario = cuenta(usuarioId);
        return inscripciones.listarVigentesDeJugador(usuario.getJugador().principal().getId()).stream()
                .map(i -> new MiInscripcionResponse(EventoPublicaResponse.de(i.getEvento()), lugarEnEspera(i), i.getDeckList()))
                .toList();
    }

    // ------------------------------------------------------------------ público

    @Transactional(readOnly = true)
    public InscriptosResponse inscriptos(long eventoId) {
        Evento evento = eventos.buscarPorId(eventoId).filter(Evento::isPublicado)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        List<Inscripcion> todas = inscripciones.listarDeEvento(eventoId);
        Function<Inscripcion, JugadorRef> ref = i -> {
            Jugador j = i.getJugador().principal();
            return new JugadorRef(j.getId(), j.getNombre());
        };
        return new InscriptosResponse(evento.getCupo(), evento.inscripcionAbierta(),
                todas.stream().filter(i -> !i.isEnEspera()).map(ref).toList(),
                todas.stream().filter(Inscripcion::isEnEspera).map(ref).toList());
    }

    // ------------------------------------------------------------------ interno

    /** El evento bloqueado, si es de la tienda del usuario, su rol puede esa tarea y todavía se puede anotar. */
    private Evento abiertaDeLaTienda(Long usuarioId, long eventoId, Tarea tarea) {
        return abierto(panel.propioBloqueado(usuarioId, eventoId, tarea));
    }

    /** El evento bloqueado, si está publicado y todavía se puede anotar. */
    private Evento abierto(long eventoId) {
        return abierto(eventos.bloquear(eventoId).filter(Evento::isPublicado)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId)));
    }

    private static Evento abierto(Evento evento) {
        if (evento.getCupo() == null) {
            throw new DatoInvalidoException("En este evento no hay inscripción.");
        }
        if (!evento.inscripcionAbierta()) {
            throw new DatoInvalidoException("El evento ya empezó: la lista la maneja la tienda.");
        }
        return evento;
    }

    /** B20: en el repechaje juegan solo los que salen de la tabla de la liga; no se anota nadie más. */
    private static Evento sinRepechaje(Evento evento) {
        if (evento.getTipo() == TipoEvento.REPECHAJE) {
            throw new DatoInvalidoException("En el repechaje juegan solo los que salieron de la tabla de la liga.");
        }
        return evento;
    }

    private boolean lleno(Evento evento) {
        return inscripciones.contarAnotados(evento.getId()) >= evento.getCupo();
    }

    private void quitar(Evento evento, Inscripcion inscripcion) {
        boolean teniaLugar = !inscripcion.isEnEspera();
        inscripciones.borrar(inscripcion);
        inscripciones.flush();
        if (teniaLugar) {
            completarConEspera(evento);
        }
    }

    /** Mientras haya lugar, sube el primero de la espera y le avisa por mail (si tiene cuenta). */
    private void completarConEspera(Evento evento) {
        while (!lleno(evento)) {
            Optional<Inscripcion> siguiente = inscripciones.primeroEnEspera(evento.getId());
            if (siguiente.isEmpty()) {
                return;
            }
            Inscripcion sube = siguiente.get();
            sube.setEnEspera(false);
            inscripciones.flush();
            log.info("{} subió de la lista de espera (evento {})", sube.getJugador().getNombre(), evento.getId());
            avisar(sube, cuenta -> correos.lugarLiberado(cuenta, evento));
        }
    }

    /** La cuenta del anotado (aunque lo haya anotado la tienda), si tiene mail. */
    private Optional<Usuario> conMail(Inscripcion inscripcion) {
        return Optional.ofNullable(inscripcion.getUsuario())
                .or(() -> usuarios.buscarPorJugador(inscripcion.getJugador().getId()))
                .filter(cuenta -> cuenta.getEmail() != null);
    }

    private Integer lugarEnEspera(Inscripcion inscripcion) {
        if (!inscripcion.isEnEspera()) {
            return null;
        }
        List<Inscripcion> espera = inscripciones.listarDeEvento(inscripcion.getEvento().getId()).stream()
                .filter(Inscripcion::isEnEspera).toList();
        return espera.indexOf(inscripcion) + 1;
    }

    private Inscripcion delEvento(Evento evento, long inscripcionId) {
        return inscripciones.buscarPorId(inscripcionId)
                .filter(i -> i.getEvento().getId().equals(evento.getId()))
                .orElseThrow(() -> new NoEncontradoException("Esa persona no está en la lista de este evento."));
    }

    private Usuario cuenta(Long usuarioId) {
        Usuario usuario = usuarioId == null ? null : usuarios.buscarConJugador(usuarioId).orElse(null);
        if (usuario == null || usuario.getJugador() == null) {
            throw new SinPermisoException("Para anotarte necesitás una cuenta de jugador confirmada.");
        }
        return usuario;
    }
}
