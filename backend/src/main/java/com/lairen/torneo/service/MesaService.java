package com.lairen.torneo.service;

import com.lairen.torneo.dto.MesaResponse;
import com.lairen.torneo.dto.RelojResponse;
import com.lairen.torneo.dto.SancionResponse;
import com.lairen.torneo.dto.publico.VivoResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EmparejamientoRepository;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.PartidoRepository.MiPartido;
import com.lairen.torneo.repository.SancionRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * S7: "Mi mesa" del jugador en el evento en curso. Los dos jugadores mueven el mismo contador de vidas
 * (arrancan en 20); cuando alguien llega a 0, el game es para el rival y las vidas vuelven a 20. El
 * resultado vale con el primero que lo reporta; si hay un error, lo corrige el juez. En las rondas suizas
 * el jugador puede dejar el torneo (drop): termina la que está jugando y no lo emparejan más.
 *
 * Cada cambio bloquea la fila del partido: dos celulares tocando a la vez no se pisan.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class MesaService {

    private final PartidoRepository partidos;
    private final EventoRepository eventos;
    private final InscripcionRepository inscripciones;
    private final EmparejamientoRepository borradores;
    private final UsuarioRepository usuarios;
    private final SancionRepository sanciones;
    private final RondaService rondas;

    /** Mi mesa actual (o la última que jugué en el evento en curso); vacío si no estoy jugando ninguna. */
    @Transactional(readOnly = true)
    public Optional<MesaResponse> miMesa(Long usuarioId) {
        return partidos.miPartido(usuarioId).map(this::respuesta).or(() -> {
            jugadorDe(usuarioId); // sin jugador es un error; con jugador, no está jugando
            return Optional.empty();
        });
    }

    public MesaResponse vidas(Long usuarioId, Long jugadorId, int cambio) {
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        boolean deA = esJugadorA(p, jugadorId);
        int vidas = Math.min(999, (deA ? p.getVidasA() : p.getVidasB()) + cambio);
        if (vidas <= 0) { // game para el rival y vuelven a 20
            if (deA) {
                p.setMarcadorB(Math.min(p.gamesParaGanar(), p.getMarcadorB() + 1));
            } else {
                p.setMarcadorA(Math.min(p.gamesParaGanar(), p.getMarcadorA() + 1));
            }
            p.setVidasA(Partido.VIDAS_INICIALES);
            p.setVidasB(Partido.VIDAS_INICIALES);
        } else if (deA) {
            p.setVidasA(vidas);
        } else {
            p.setVidasB(vidas);
        }
        return respuesta(usuarioId);
    }

    /** Corregir los games a mano (+1 / -1). */
    public MesaResponse games(Long usuarioId, Long jugadorId, int cambio) {
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        if (esJugadorA(p, jugadorId)) {
            p.setMarcadorA(Math.clamp(p.getMarcadorA() + cambio, 0, p.gamesParaGanar()));
        } else {
            p.setMarcadorB(Math.clamp(p.getMarcadorB() + cambio, 0, p.gamesParaGanar()));
        }
        return respuesta(usuarioId);
    }

    /** El contador de turnos del tiempo adicional (0 a 6). */
    public MesaResponse turno(Long usuarioId, int cambio) {
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        int actual = p.getTurnoAdicional() == null ? 0 : p.getTurnoAdicional();
        p.setTurnoAdicional(Math.clamp(actual + cambio, 0, RelojResponse.TURNOS_ADICIONALES));
        return respuesta(usuarioId);
    }

    /** Reporta el resultado del match (vale el primero que reporta). */
    public MesaResponse reportar(Long usuarioId, int gamesMios, int gamesRival) {
        // primero el evento y después la mesa, como el juez: las dos últimas mesas a la vez se esperan y una cierra la ronda
        partidos.ultimoEnCurso(jugadorDe(usuarioId).getId()).ifPresent(p -> eventos.bloquear(p.getEvento().getId()));
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        boolean soyA = p.getJugadorA().getId().equals(m.yo.getId());
        Resultados.registrar(p, soyA ? gamesMios : gamesRival, soyA ? gamesRival : gamesMios,
                usuarios.referencia(usuarioId));
        partidos.flush();
        rondas.recalcularSiCerro(p.getEvento());
        log.info("Evento {} mesa {}: {} reportó {}-{}", p.getEvento().getId(), p.getMesa(), m.yo.getNombre(), gamesMios, gamesRival);
        return respuesta(usuarioId);
    }

    /** Dejar el torneo: si está jugando, termina esa mesa. Sigue en el standing con lo que jugó. */
    public MesaResponse drop(Long usuarioId) {
        Jugador yo = jugadorDe(usuarioId);
        Partido p = partidos.ultimoEnCurso(yo.getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás jugando ningún evento."));
        Evento evento = eventos.bloquear(p.getEvento().getId()).orElseThrow();
        if (p.isEnJuego() && p.esCorte()) {
            throw new DatoInvalidoException("En el top avisale al juez: tu rival pasa.");
        }
        if (!borradores.listarDeEvento(evento.getId()).isEmpty()) {
            throw new DatoInvalidoException("El juez ya está armando la ronda siguiente: avisale a él que te vas.");
        }
        Inscripcion inscripcion = inscripciones.buscar(evento.getId(), yo.getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás anotado en este evento."));
        if (inscripcion.getDropEnRonda() != null) {
            throw new DatoInvalidoException("Ya dejaste el torneo.");
        }
        int publicadas = (int) partidos.listarPorEvento(evento.getId()).stream().map(Partido::getRonda).distinct().count();
        inscripcion.setDropEnRonda(publicadas);
        log.info("Evento {}: {} dejó el torneo después de la ronda {}", evento.getId(), yo.getNombre(), publicadas);
        return respuesta(usuarioId);
    }

    // ------------------------------------------------------------------ público

    /** La ronda en juego con vidas y reloj (la página en vivo la pide por EventosGuardados). */
    @Transactional(readOnly = true)
    public VivoResponse vivo(long eventoId) {
        Evento evento = eventos.buscarPorId(eventoId)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        List<Partido> todos = partidos.listarPorEvento(eventoId);
        if (todos.isEmpty()) {
            return new VivoResponse(eventoId, null, null, null, List.of());
        }
        int ultima = todos.getLast().getRonda();
        List<VivoResponse.Mesa> mesas = todos.stream().filter(p -> p.getRonda() == ultima)
                .map(p -> new VivoResponse.Mesa(p.getMesa(), MesaResponse.Lado.de(p, true), MesaResponse.Lado.de(p, false),
                        p.isEnJuego(), p.getGanador() == null ? null : p.getGanador().getId(),
                        p.getGamesGanador(), p.getGamesPerdedor(), p.getTurnoAdicional()))
                .toList();
        Partido muestra = todos.getLast();
        return new VivoResponse(eventoId, ultima, muestra.getEtiquetaRonda(), RelojResponse.de(evento, ultima), mesas);
    }

    // ------------------------------------------------------------------ interno

    private record Mesa(Partido partido, Jugador yo) {
    }

    /** Mi mesa, bloqueada, si todavía está en juego. */
    private Mesa mesaEnJuego(Long usuarioId) {
        Jugador yo = jugadorDe(usuarioId);
        Partido ultimo = partidos.ultimoEnCurso(yo.getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás jugando ningún evento."));
        Partido p = partidos.bloquear(ultimo.getId()).orElseThrow();
        if (p.esBye()) {
            throw new DatoInvalidoException("Esta ronda tenés bye: ya la ganaste 2-0.");
        }
        if (!p.isEnJuego()) {
            throw new DatoInvalidoException("Tu mesa ya tiene resultado. Si hay un error, hablá con el juez.");
        }
        return new Mesa(p, yo);
    }

    /** true si el jugador es el A de la mesa; si no es de la mesa, error. */
    private static boolean esJugadorA(Partido p, Long jugadorId) {
        if (jugadorId != null && jugadorId.equals(p.getJugadorA().getId())) {
            return true;
        }
        if (jugadorId != null && p.getJugadorB() != null && jugadorId.equals(p.getJugadorB().getId())) {
            return false;
        }
        throw new DatoInvalidoException("Ese jugador no está en tu mesa.");
    }

    private Jugador jugadorDe(Long usuarioId) {
        Usuario u = usuarioId == null ? null : usuarios.buscarConJugador(usuarioId).orElse(null);
        if (u == null || u.getJugador() == null) {
            throw new SinPermisoException("Necesitás una cuenta de jugador confirmada.");
        }
        return u.getJugador().principal();
    }

    /** Después de un cambio. */
    private MesaResponse respuesta(Long usuarioId) {
        return partidos.miPartido(usuarioId).map(this::respuesta).orElseThrow();
    }

    private MesaResponse respuesta(MiPartido mio) {
        Partido p = mio.partido();
        Jugador yo = mio.yo();
        boolean soyA = p.getJugadorA().getId().equals(yo.getId());
        MesaResponse.Lado a = MesaResponse.Lado.de(p, true);
        MesaResponse.Lado b = MesaResponse.Lado.de(p, false);
        Jugador rival = soyA ? p.getJugadorB() : p.getJugadorA();
        Evento evento = p.getEvento();
        boolean drop = mio.mia() != null && mio.mia().getDropEnRonda() != null;
        return new MesaResponse(evento.getId(), evento.getTienda().getNombre(), p.getRonda(), p.getEtiquetaRonda(), p.getMesa(),
                p.getId(), soyA ? a : b, soyA ? b : a, mio.rivalConCuenta() > 0, p.isEnJuego(),
                p.getGanador() == null ? null : p.getGanador().getId(), p.getGamesGanador(), p.getGamesPerdedor(),
                p.quienReporto(), p.getTurnoAdicional(),
                RelojResponse.de(evento, p.getRonda()), p.esCorte(), !p.esCorte() && !drop && evento.getEstado() == EstadoEvento.EN_CURSO,
                drop, p.gamesParaGanar(), listaDe(evento, p.getRonda(), rival),
                mio.sanciones() == 0 ? List.of() : sanciones.listarPorEvento(evento.getId()).stream()
                        .filter(x -> x.getInscripcion().getJugador().getId().equals(yo.getId())).map(SancionResponse::de).toList());
    }

    /** La deck list del rival: la ve solo durante los 5 minutos de ver el mazo, si el evento los tiene (B8, B9). */
    private String listaDe(Evento evento, int ronda, Jugador rival) {
        RelojResponse reloj = RelojResponse.de(evento, ronda);
        if (rival == null || reloj == null || !reloj.viendoMazo()) {
            return null;
        }
        return inscripciones.buscar(evento.getId(), rival.getId()).map(Inscripcion::getDeckList).orElse(null);
    }
}
