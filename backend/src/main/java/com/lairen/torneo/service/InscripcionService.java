package com.lairen.torneo.service;

import com.lairen.torneo.dto.AgregarJugadorRequest;
import com.lairen.torneo.dto.CrearFechaRequest;
import com.lairen.torneo.dto.EditarFechaRequest;
import com.lairen.torneo.dto.FechaResponse;
import com.lairen.torneo.dto.InscripcionTiendaResponse;
import com.lairen.torneo.dto.InscripcionesTiendaResponse;
import com.lairen.torneo.dto.MiInscripcionResponse;
import com.lairen.torneo.dto.SemanaTiendaResponse;
import com.lairen.torneo.dto.publico.FechaPublicaResponse;
import com.lairen.torneo.dto.publico.InscriptosResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Semana;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.mail.CorreosCuenta;
import com.lairen.torneo.mail.MailPendiente;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.SemanaRepository;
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
 * S5: la tienda crea su fecha (semana del admin, día y hora, cupo) y la gente se anota. Si el cupo
 * está lleno queda en espera; cuando se libera un lugar sube el primero de la espera y le llega un
 * mail. Hasta que la tienda empieza la fecha se puede anotar, bajar y marcar presentes; al empezar,
 * los que no están presentes no juegan.
 *
 * Toda operación que cambia la lista bloquea la fila de la fecha: dos personas que se anotan a la
 * vez en el último lugar no pueden quedar las dos adentro.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class InscripcionService {

    /** Las fechas se cargan en hora de Argentina. */
    public static final ZoneId ZONA = ZoneId.of("America/Argentina/Buenos_Aires");

    private final FechaRepository fechas;
    private final SemanaRepository semanas;
    private final InscripcionRepository inscripciones;
    private final JugadorRepository jugadores;
    private final UsuarioRepository usuarios;
    private final PanelTiendaService panel;
    private final CorreosCuenta correos;
    private final ApplicationEventPublisher eventos;

    // ------------------------------------------------------------------ tienda: la fecha

    /** Las semanas que creó el admin y, para cada una, la fecha de la tienda (si ya tiene). */
    @Transactional(readOnly = true)
    public List<SemanaTiendaResponse> semanas(Long usuarioId) {
        Tienda tienda = panel.tiendaDe(usuarioId);
        Map<Integer, Long> propias = fechas.listarDeTienda(tienda.getId()).stream()
                .collect(Collectors.toMap(f -> f.getSemana().getNumero(), Fecha::getId, (a, b) -> a));
        return semanas.listarTodos().stream()
                .sorted(Comparator.comparing(Semana::getNumero))
                .map(s -> new SemanaTiendaResponse(s.getNumero(), propias.get(s.getNumero())))
                .toList();
    }

    public FechaResponse crear(Long usuarioId, CrearFechaRequest pedido) {
        Tienda tienda = panel.tiendaDe(usuarioId);
        Semana semana = semanas.buscarPorNumero(pedido.semana()).orElseThrow(() -> new DatoInvalidoException(
                "La semana " + pedido.semana() + " todavía no existe. Pedile al admin que la cree."));
        if (fechas.listarPorSemana(semana.getId()).stream().anyMatch(f -> f.getTienda().equals(tienda))) {
            throw new DatoInvalidoException("Ya tenés una fecha en la semana " + semana.getNumero() + ".");
        }
        Fecha fecha = new Fecha(tienda, semana, EstadoFecha.PROXIMA, usuarios.referencia(usuarioId));
        programar(fecha, pedido.inicio(), pedido.cupo());
        fecha.setTopCut(pedido.topCut());
        fechas.guardar(fecha);
        log.info("{} creó su fecha de la semana {} ({} lugares, top {})", tienda.getNombre(), semana.getNumero(),
                pedido.cupo(), pedido.topCut());
        return FechaResponse.paraTienda(fecha);
    }

    /** Cambiar día, hora o cupo antes de empezar. Si sube el cupo, sube gente de la espera. */
    public FechaResponse editar(Long usuarioId, long fechaId, EditarFechaRequest pedido) {
        Fecha fecha = abiertaDeLaTienda(usuarioId, fechaId);
        long anotados = inscripciones.contarAnotados(fechaId);
        if (pedido.cupo() < anotados) {
            throw new DatoInvalidoException("Ya hay " + anotados + " anotados: el cupo no puede ser menor. "
                    + "Si hace falta, sacá a alguien de la lista primero.");
        }
        programar(fecha, pedido.inicio(), pedido.cupo());
        fecha.setTopCut(pedido.topCut());
        completarConEspera(fecha);
        return FechaResponse.paraTienda(fecha);
    }

    private static void programar(Fecha fecha, LocalDateTime inicio, int cupo) {
        Instant cuando = inicio.atZone(ZONA).toInstant();
        if (cuando.isBefore(Instant.now().minusSeconds(3600))) {
            throw new DatoInvalidoException("La fecha tiene que ser de hoy en adelante.");
        }
        fecha.setInicio(cuando);
        fecha.setDia(inicio.toLocalDate());
        fecha.setCupo(cupo);
    }

    /** Cierra la inscripción: desde acá juegan solo los presentes (S6 arma las rondas). */
    public FechaResponse empezar(Long usuarioId, long fechaId) {
        Fecha fecha = abiertaDeLaTienda(usuarioId, fechaId);
        long presentes = inscripciones.listarDeFecha(fechaId).stream().filter(Inscripcion::isPresente).count();
        if (presentes < 2) {
            throw new DatoInvalidoException("Marcá quiénes vinieron: hacen falta al menos 2 presentes para empezar.");
        }
        fecha.setEstado(EstadoFecha.EN_CURSO);
        fecha.setRondasSuizas(com.lairen.torneo.suizo.Emparejador.rondasPropuestas((int) presentes));
        log.info("{} empezó su fecha de la semana {} con {} presentes", fecha.getTienda().getNombre(),
                fecha.getSemana().getNumero(), presentes);
        return FechaResponse.paraTienda(fecha);
    }

    // ------------------------------------------------------------------ tienda: la lista

    @Transactional(readOnly = true)
    public InscripcionesTiendaResponse lista(Long usuarioId, long fechaId) {
        Fecha fecha = panel.propia(usuarioId, fechaId);
        List<Inscripcion> todas = inscripciones.listarDeFecha(fechaId);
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
        return new InscripcionesTiendaResponse(FechaResponse.paraTienda(fecha), fecha.inscripcionAbierta(),
                presentes, anotados, espera);
    }

    /** La tienda o el juez anota a alguien que ya jugó (jugadorId) o a alguien nuevo (nombre). */
    public InscripcionesTiendaResponse agregar(Long usuarioId, long fechaId, AgregarJugadorRequest pedido) {
        Fecha fecha = abiertaDeLaTienda(usuarioId, fechaId);
        Jugador jugador;
        if (pedido.jugadorId() != null) {
            jugador = principal(jugadores.buscarPorId(pedido.jugadorId())
                    .orElseThrow(() -> new NoEncontradoException("No existe el jugador " + pedido.jugadorId())));
        } else {
            String nombre = pedido.nombre() == null ? "" : pedido.nombre().trim().replaceAll("\\s+", " ");
            if (nombre.length() < 2) {
                throw new DatoInvalidoException("Elegí un jugador o escribí el nombre del nuevo.");
            }
            jugador = jugadores.guardar(new Jugador(nombre));
        }
        if (inscripciones.buscar(fechaId, jugador.getId()).isPresent()) {
            throw new DatoInvalidoException(jugador.getNombre() + " ya está en la lista.");
        }
        inscripciones.guardar(new Inscripcion(fecha, jugador, null, usuarios.referencia(usuarioId), lleno(fecha)));
        return lista(usuarioId, fechaId);
    }

    /** Saca a alguien de la lista; si tenía lugar, sube el primero de la espera. */
    public InscripcionesTiendaResponse sacar(Long usuarioId, long fechaId, long inscripcionId) {
        Fecha fecha = abiertaDeLaTienda(usuarioId, fechaId);
        Inscripcion inscripcion = deLaFecha(fecha, inscripcionId);
        quitar(fecha, inscripcion);
        return lista(usuarioId, fechaId);
    }

    public InscripcionesTiendaResponse presente(Long usuarioId, long fechaId, long inscripcionId, boolean presente) {
        Fecha fecha = abiertaDeLaTienda(usuarioId, fechaId);
        Inscripcion inscripcion = deLaFecha(fecha, inscripcionId);
        if (inscripcion.isEnEspera() && presente) {
            throw new DatoInvalidoException(inscripcion.getJugador().getNombre()
                    + " está en la lista de espera. Subí el cupo o sacá a alguien para que tenga lugar.");
        }
        inscripcion.setPresente(presente);
        return lista(usuarioId, fechaId);
    }

    /** "Todos presentes": marca a todos los que tienen lugar. */
    public InscripcionesTiendaResponse todosPresentes(Long usuarioId, long fechaId) {
        abiertaDeLaTienda(usuarioId, fechaId);
        inscripciones.listarDeFecha(fechaId).stream().filter(i -> !i.isEnEspera()).forEach(i -> i.setPresente(true));
        return lista(usuarioId, fechaId);
    }

    // ------------------------------------------------------------------ jugador

    /** El jugador se anota con su cuenta. Devuelve su lugar en la espera (null si entró). */
    public MiInscripcionResponse anotarme(Long usuarioId, long fechaId) {
        Usuario usuario = cuenta(usuarioId);
        Fecha fecha = abierta(fechaId);
        Jugador jugador = principal(usuario.getJugador());
        if (inscripciones.buscar(fechaId, jugador.getId()).isPresent()) {
            throw new DatoInvalidoException("Ya estás anotado en esta fecha.");
        }
        Inscripcion nueva = inscripciones.guardar(new Inscripcion(fecha, jugador, usuario, null, lleno(fecha)));
        return new MiInscripcionResponse(FechaPublicaResponse.de(fecha), lugarEnEspera(nueva));
    }

    /** El jugador se baja; si tenía lugar, sube el primero de la espera. */
    public void bajarme(Long usuarioId, long fechaId) {
        Usuario usuario = cuenta(usuarioId);
        Fecha fecha = abierta(fechaId);
        Inscripcion inscripcion = inscripciones.buscar(fechaId, principal(usuario.getJugador()).getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás anotado en esta fecha."));
        quitar(fecha, inscripcion);
    }

    @Transactional(readOnly = true)
    public List<MiInscripcionResponse> misInscripciones(Long usuarioId) {
        Usuario usuario = cuenta(usuarioId);
        return inscripciones.listarVigentesDeJugador(principal(usuario.getJugador()).getId()).stream()
                .map(i -> new MiInscripcionResponse(FechaPublicaResponse.de(i.getFecha()), lugarEnEspera(i)))
                .toList();
    }

    // ------------------------------------------------------------------ público

    @Transactional(readOnly = true)
    public InscriptosResponse inscriptos(long fechaId) {
        Fecha fecha = fechas.buscarPorId(fechaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        List<Inscripcion> todas = inscripciones.listarDeFecha(fechaId);
        Function<Inscripcion, JugadorRef> ref = i -> {
            Jugador j = principal(i.getJugador());
            return new JugadorRef(j.getId(), j.getNombre());
        };
        return new InscriptosResponse(fecha.getCupo(), fecha.inscripcionAbierta(),
                todas.stream().filter(i -> !i.isEnEspera()).map(ref).toList(),
                todas.stream().filter(Inscripcion::isEnEspera).map(ref).toList());
    }

    // ------------------------------------------------------------------ interno

    /** Primero bloquea (así el estado que mira es el último) y después controla que sea de su tienda. */
    private Fecha abiertaDeLaTienda(Long usuarioId, long fechaId) {
        Long tiendaId = panel.tiendaDe(usuarioId).getId();
        Fecha fecha = fechas.bloquear(fechaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        if (!fecha.getTienda().getId().equals(tiendaId)) {
            throw new SinPermisoException("Esa fecha es de " + fecha.getTienda().getNombre() + ", no de tu tienda");
        }
        return abierta(fechaId);
    }

    /** La fecha bloqueada, si todavía se puede anotar. */
    private Fecha abierta(long fechaId) {
        Fecha fecha = fechas.bloquear(fechaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        if (fecha.getEstado() == EstadoFecha.NO_JUGADA || fecha.getCupo() == null) {
            throw new DatoInvalidoException("En esta fecha no hay inscripción.");
        }
        if (!fecha.inscripcionAbierta()) {
            throw new DatoInvalidoException("La fecha ya empezó: la lista la maneja la tienda.");
        }
        return fecha;
    }

    private boolean lleno(Fecha fecha) {
        return inscripciones.contarAnotados(fecha.getId()) >= fecha.getCupo();
    }

    private void quitar(Fecha fecha, Inscripcion inscripcion) {
        boolean teniaLugar = !inscripcion.isEnEspera();
        inscripciones.borrar(inscripcion);
        inscripciones.flush();
        if (teniaLugar) {
            completarConEspera(fecha);
        }
    }

    /** Mientras haya lugar, sube el primero de la espera y le avisa por mail (si tiene cuenta). */
    private void completarConEspera(Fecha fecha) {
        while (!lleno(fecha)) {
            Optional<Inscripcion> siguiente = inscripciones.primeroEnEspera(fecha.getId());
            if (siguiente.isEmpty()) {
                return;
            }
            Inscripcion sube = siguiente.get();
            sube.setEnEspera(false);
            inscripciones.flush();
            log.info("{} subió de la lista de espera (fecha {})", sube.getJugador().getNombre(), fecha.getId());
            Usuario cuenta = sube.getUsuario() != null ? sube.getUsuario()
                    : usuarios.buscarPorJugador(sube.getJugador().getId()).orElse(null);
            if (cuenta != null && cuenta.getEmail() != null) {
                eventos.publishEvent(new MailPendiente(correos.lugarLiberado(cuenta, fecha)));
            }
        }
    }

    private Integer lugarEnEspera(Inscripcion inscripcion) {
        if (!inscripcion.isEnEspera()) {
            return null;
        }
        List<Inscripcion> espera = inscripciones.listarDeFecha(inscripcion.getFecha().getId()).stream()
                .filter(Inscripcion::isEnEspera).toList();
        return espera.indexOf(inscripcion) + 1;
    }

    private Inscripcion deLaFecha(Fecha fecha, long inscripcionId) {
        return inscripciones.buscarPorId(inscripcionId)
                .filter(i -> i.getFecha().getId().equals(fecha.getId()))
                .orElseThrow(() -> new NoEncontradoException("Esa persona no está en la lista de esta fecha."));
    }

    private Usuario cuenta(Long usuarioId) {
        Usuario usuario = usuarioId == null ? null : usuarios.buscarConJugador(usuarioId).orElse(null);
        if (usuario == null || usuario.getJugador() == null) {
            throw new SinPermisoException("Para anotarte necesitás una cuenta de jugador confirmada.");
        }
        return usuario;
    }

    /** Si la cuenta fue unida a otra, el principal. */
    private static Jugador principal(Jugador jugador) {
        Jugador actual = jugador;
        while (actual.getUnidoA() != null) {
            actual = actual.getUnidoA();
        }
        return actual;
    }
}
