package com.lairen.torneo.service;

import com.lairen.torneo.dto.AgregarJugadorRequest;
import com.lairen.torneo.dto.CrearEspecialRequest;
import com.lairen.torneo.dto.CrearEventoRequest;
import com.lairen.torneo.dto.DatosDelEvento;
import com.lairen.torneo.dto.CrearTorneoRequest;
import com.lairen.torneo.dto.EditarEventoRequest;
import com.lairen.torneo.dto.EventoResponse;
import com.lairen.torneo.dto.InscripcionTiendaResponse;
import com.lairen.torneo.dto.InscripcionesTiendaResponse;
import com.lairen.torneo.dto.MiInscripcionResponse;
import com.lairen.torneo.dto.SemanaTiendaResponse;
import com.lairen.torneo.dto.publico.EventoPublicaResponse;
import com.lairen.torneo.dto.publico.InscriptosResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Semana;
import com.lairen.torneo.entity.Tarea;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.SemanaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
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
 * S5: la tienda crea su evento (semana del admin, día y hora, cupo) y la gente se anota. Si el cupo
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

    private final EventoRepository eventos;
    private final SemanaRepository semanas;
    private final TiendaRepository tiendas;
    private final InscripcionRepository inscripciones;
    private final JugadorRepository jugadores;
    private final UsuarioRepository usuarios;
    private final PanelTiendaService panel;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher publicador;

    // ------------------------------------------------------------------ tienda: el evento

    /** Las semanas que creó el admin y, para cada una, el evento de la tienda (si ya tiene). */
    @Transactional(readOnly = true)
    public List<SemanaTiendaResponse> semanas(Long usuarioId, Long tiendaId) {
        Tienda tienda = panel.delTorneo(usuarioId, tiendaId, Tarea.EVENTOS);
        Map<Integer, Long> propias = eventos.listarDeTienda(tienda.getId()).stream().filter(f -> f.getSemana() != null)
                .collect(Collectors.toMap(f -> f.getSemana().getNumero(), Evento::getId, (a, b) -> a));
        return semanas.listarTodos().stream()
                .sorted(Comparator.comparing(Semana::getNumero))
                .map(s -> new SemanaTiendaResponse(s.getNumero(), propias.get(s.getNumero())))
                .toList();
    }

    /** @param tiendaId la tienda en la que trabaja (header X-Tienda); null si está en un solo equipo */
    public EventoResponse crear(Long usuarioId, Long tiendaId, CrearEventoRequest pedido) {
        Tienda tienda = panel.delTorneo(usuarioId, tiendaId, Tarea.EVENTOS);
        Semana semana = semanas.buscarPorNumero(pedido.semana()).orElseThrow(() -> new DatoInvalidoException(
                "La semana " + pedido.semana() + " todavía no existe. Pedile al admin que la cree."));
        if (eventos.listarPorSemana(semana.getId()).stream().anyMatch(f -> f.getTienda().equals(tienda))) {
            throw new DatoInvalidoException("Ya tenés un evento en la semana " + semana.getNumero() + ".");
        }
        Evento evento = new Evento(tienda, semana, EstadoEvento.PROXIMA, usuarios.referencia(usuarioId));
        programar(evento, pedido);
        eventos.guardar(evento);
        log.info("{} creó su evento de la semana {} ({} lugares, top {})", tienda.getNombre(), semana.getNumero(),
                pedido.cupo(), pedido.topCut());
        return EventoResponse.paraTienda(evento);
    }

    /** Un torneo propio (B6): lo puede crear cualquier tienda, juegue o no el Entretienda. */
    public EventoResponse crearTorneo(Long usuarioId, Long tiendaId, CrearTorneoRequest pedido) {
        Tienda tienda = panel.tiendaDe(usuarioId, tiendaId, Tarea.EVENTOS);
        return crearSinSemana(new Evento(tienda, TipoEvento.TORNEO, pedido.nombre(), usuarios.referencia(usuarioId)), pedido);
    }

    /** Un especial (Copa, Regional, ...): solo el admin, en cualquier tienda que no esté pausada. */
    public EventoResponse crearEspecial(Long adminId, CrearEspecialRequest pedido) {
        if (!pedido.tipo().especial()) {
            throw new DatoInvalidoException("El admin crea solo especiales: Copa, Regional, Clasificatorio, Nacional, "
                    + "Winter Cup o Summer Cup.");
        }
        Tienda tienda = tiendas.buscarPorId(pedido.tiendaId())
                .orElseThrow(() -> new NoEncontradoException("No existe la tienda " + pedido.tiendaId()));
        if (tienda.isPausada()) {
            throw new DatoInvalidoException(tienda.getNombre() + " está pausada: reactivala antes de armarle un evento.");
        }
        return crearSinSemana(new Evento(tienda, pedido.tipo(), pedido.nombre(), usuarios.referencia(adminId)), pedido);
    }

    private EventoResponse crearSinSemana(Evento evento, DatosDelEvento pedido) {
        programar(evento, pedido);
        eventos.guardar(evento);
        log.info("{} creó {} ({} lugares, top {})", evento.getTienda().getNombre(), evento.getNombre(), pedido.cupo(),
                pedido.topCut());
        return EventoResponse.paraTienda(evento);
    }

    /** Cambiar día, hora o cupo antes de empezar. Si sube el cupo, sube gente de la espera. */
    public EventoResponse editar(Long usuarioId, long eventoId, EditarEventoRequest pedido) {
        Evento evento = abiertaDeLaTienda(usuarioId, eventoId, Tarea.EVENTOS);
        long anotados = inscripciones.contarAnotados(eventoId);
        if (pedido.cupo() < anotados) {
            throw new DatoInvalidoException("Ya hay " + anotados + " anotados: el cupo no puede ser menor. "
                    + "Si hace falta, sacá a alguien de la lista primero.");
        }
        programar(evento, pedido);
        completarConEspera(evento);
        return EventoResponse.paraTienda(evento);
    }

    private static void programar(Evento evento, DatosDelEvento pedido) {
        Instant cuando = pedido.inicio().atZone(ZONA).toInstant();
        if (cuando.isBefore(Instant.now().minusSeconds(3600))) {
            throw new DatoInvalidoException("El evento tiene que ser de hoy en adelante.");
        }
        evento.setInicio(cuando);
        evento.setDia(pedido.inicio().toLocalDate());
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

    /** A 1 salvo que el evento diga otra cosa (regla de Lairen); solo 1 o 3. */
    private static int mejorDe(Integer partidas) {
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
        if (presentes < 2) {
            throw new DatoInvalidoException("Marcá quiénes vinieron: hacen falta al menos 2 presentes para empezar.");
        }
        evento.setEstado(EstadoEvento.EN_CURSO);
        evento.setRondasSuizas(com.lairen.torneo.suizo.Emparejador.rondasPropuestas((int) presentes));
        log.info("{} empezó {} con {} presentes", evento.getTienda().getNombre(), evento.titulo(), presentes);
        return EventoResponse.paraTienda(evento);
    }

    // ------------------------------------------------------------------ tienda: la lista

    @Transactional(readOnly = true)
    public InscripcionesTiendaResponse lista(Long usuarioId, long eventoId) {
        Evento evento = panel.propio(usuarioId, eventoId, Tarea.EL_DIA);
        List<Inscripcion> todas = inscripciones.listarDeEvento(eventoId);
        List<InscripcionTiendaResponse> anotados = new ArrayList<>();
        List<InscripcionTiendaResponse> espera = new ArrayList<>();
        for (Inscripcion i : todas) {
            if (i.isEnEspera()) {
                espera.add(InscripcionTiendaResponse.de(i, espera.size() + 1));
            } else {
                anotados.add(InscripcionTiendaResponse.de(i, null));
            }
        }
        int presentes = (int) todas.stream().filter(Inscripcion::isPresente).count();
        return new InscripcionesTiendaResponse(EventoResponse.paraTienda(evento), evento.inscripcionAbierta(),
                presentes, anotados, espera);
    }

    /** La tienda o el juez anota a alguien que ya jugó (jugadorId) o a alguien nuevo (nombre). */
    public InscripcionesTiendaResponse agregar(Long usuarioId, long eventoId, AgregarJugadorRequest pedido) {
        Evento evento = abiertaDeLaTienda(usuarioId, eventoId, Tarea.EL_DIA);
        Jugador jugador;
        if (pedido.jugadorId() != null) {
            jugador = jugadores.buscarPorId(pedido.jugadorId())
                    .orElseThrow(() -> new NoEncontradoException("No existe el jugador " + pedido.jugadorId()))
                    .principal();
        } else {
            String nombre = pedido.nombre() == null ? "" : pedido.nombre().trim().replaceAll("\\s+", " ");
            if (nombre.length() < 2) {
                throw new DatoInvalidoException("Elegí un jugador o escribí el nombre del nuevo.");
            }
            jugador = jugadores.guardar(new Jugador(nombre));
        }
        if (inscripciones.buscar(eventoId, jugador.getId()).isPresent()) {
            throw new DatoInvalidoException(jugador.getNombre() + " ya está en la lista.");
        }
        if (evento.isPideLista() && usuarios.buscarPorJugador(jugador.getId()).isEmpty()) {
            throw new DatoInvalidoException("Este evento pide deck list: " + jugador.getNombre()
                    + " tiene que crearse una cuenta, anotarse y cargarla.");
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

    // ------------------------------------------------------------------ jugador

    /** El jugador se anota con su cuenta. Devuelve su lugar en la espera (null si entró). */
    public MiInscripcionResponse anotarme(Long usuarioId, long eventoId) {
        Usuario usuario = cuenta(usuarioId);
        Evento evento = abierto(eventoId);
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
        Evento evento = eventos.buscarPorId(eventoId)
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

    /** El evento bloqueado, si todavía se puede anotar. */
    private Evento abierto(long eventoId) {
        return abierto(eventos.bloquear(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId)));
    }

    private static Evento abierto(Evento evento) {
        if (evento.getEstado() == EstadoEvento.NO_JUGADA || evento.getCupo() == null) {
            throw new DatoInvalidoException("En este evento no hay inscripción.");
        }
        if (!evento.inscripcionAbierta()) {
            throw new DatoInvalidoException("El evento ya empezó: la lista la maneja la tienda.");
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
            Usuario cuenta = sube.getUsuario() != null ? sube.getUsuario()
                    : usuarios.buscarPorJugador(sube.getJugador().getId()).orElse(null);
            if (cuenta != null && cuenta.getEmail() != null) {
                publicador.publishEvent(new MailPendiente(correos.lugarLiberado(cuenta, evento)));
            }
        }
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
