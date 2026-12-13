package com.lairen.torneo.service;

import com.lairen.torneo.dto.MesaResponse;
import com.lairen.torneo.dto.RelojResponse;
import com.lairen.torneo.dto.publico.VivoResponse;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EmparejamientoRepository;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * S7: "Mi mesa" del jugador en la fecha en curso. Los dos jugadores mueven el mismo contador de vidas
 * (arrancan en 20); cuando alguien llega a 0, el game es para el rival y las vidas vuelven a 20. El
 * resultado vale con el primero que lo reporta; si hay un error, lo corrige el juez. Después de tener
 * su resultado, el jugador puede dejar el torneo (drop).
 *
 * Cada cambio bloquea la fila del partido: dos celulares tocando a la vez no se pisan.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class MesaService {

    private final PartidoRepository partidos;
    private final FechaRepository fechas;
    private final InscripcionRepository inscripciones;
    private final EmparejamientoRepository borradores;
    private final UsuarioRepository usuarios;
    private final RondaService rondas;

    /** Mi mesa actual (o la última que jugué en la fecha en curso); vacío si no estoy jugando ninguna. */
    @Transactional(readOnly = true)
    public Optional<MesaResponse> miMesa(Long usuarioId) {
        Jugador yo = jugadorDe(usuarioId);
        return partidos.ultimoEnCurso(yo.getId()).map(p -> respuesta(p, yo));
    }

    public MesaResponse vidas(Long usuarioId, Long jugadorId, int cambio) {
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        boolean deA = lado(p, jugadorId);
        int vidas = Math.min(999, (deA ? p.getVidasA() : p.getVidasB()) + cambio);
        if (vidas <= 0) { // game para el rival y vuelven a 20
            if (deA) {
                p.setMarcadorB(Math.min(2, p.getMarcadorB() + 1));
            } else {
                p.setMarcadorA(Math.min(2, p.getMarcadorA() + 1));
            }
            p.setVidasA(Partido.VIDAS_INICIALES);
            p.setVidasB(Partido.VIDAS_INICIALES);
        } else if (deA) {
            p.setVidasA(vidas);
        } else {
            p.setVidasB(vidas);
        }
        return respuesta(p, m.yo);
    }

    /** Corregir los games a mano (+1 / -1). */
    public MesaResponse games(Long usuarioId, Long jugadorId, int cambio) {
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        if (lado(p, jugadorId)) {
            p.setMarcadorA(Math.clamp(p.getMarcadorA() + cambio, 0, 2));
        } else {
            p.setMarcadorB(Math.clamp(p.getMarcadorB() + cambio, 0, 2));
        }
        return respuesta(p, m.yo);
    }

    /** El contador de turnos del tiempo adicional (0 a 6). */
    public MesaResponse turno(Long usuarioId, int cambio) {
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        int actual = p.getTurnoAdicional() == null ? 0 : p.getTurnoAdicional();
        p.setTurnoAdicional(Math.clamp(actual + cambio, 0, RelojResponse.TURNOS_ADICIONALES));
        return respuesta(p, m.yo);
    }

    /** Reporta el resultado del match (vale el primero que reporta). */
    public MesaResponse reportar(Long usuarioId, int gamesMios, int gamesRival) {
        Mesa m = mesaEnJuego(usuarioId);
        Partido p = m.partido;
        boolean soyA = p.getJugadorA().getId().equals(m.yo.getId());
        Resultados.registrar(p, soyA ? gamesMios : gamesRival, soyA ? gamesRival : gamesMios, esCorte(p),
                usuarios.referencia(usuarioId));
        partidos.flush();
        rondas.recalcular(p.getFecha().getId());
        log.info("Fecha {} mesa {}: {} reportó {}-{}", p.getFecha().getId(), p.getMesa(), m.yo.getNombre(), gamesMios, gamesRival);
        return respuesta(p, m.yo);
    }

    /** Dejar el torneo: solo con la mesa ya terminada. Sigue en el standing con lo que jugó. */
    public MesaResponse drop(Long usuarioId) {
        Jugador yo = jugadorDe(usuarioId);
        Partido p = partidos.ultimoEnCurso(yo.getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás jugando ninguna fecha."));
        Fecha fecha = fechas.bloquear(p.getFecha().getId()).orElseThrow();
        if (p.isEnJuego()) {
            throw new DatoInvalidoException("Primero reportá el resultado de tu mesa; después podés dejar el torneo.");
        }
        if (!borradores.listarDeFecha(fecha.getId()).isEmpty()) {
            throw new DatoInvalidoException("El juez ya está armando la ronda siguiente: avisale a él que te vas.");
        }
        Inscripcion inscripcion = inscripciones.buscar(fecha.getId(), yo.getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás anotado en esta fecha."));
        if (inscripcion.getDropEnRonda() != null) {
            throw new DatoInvalidoException("Ya dejaste el torneo.");
        }
        int publicadas = (int) partidos.listarPorFecha(fecha.getId()).stream().map(Partido::getRonda).distinct().count();
        inscripcion.setDropEnRonda(publicadas);
        log.info("Fecha {}: {} dejó el torneo después de la ronda {}", fecha.getId(), yo.getNombre(), publicadas);
        return respuesta(p, yo);
    }

    // ------------------------------------------------------------------ público

    /** La ronda en juego con vidas y reloj (cada 3 segundos desde la página en vivo). */
    @Transactional(readOnly = true)
    public VivoResponse vivo(long fechaId) {
        Fecha fecha = fechas.buscarPorId(fechaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        List<Partido> todos = partidos.listarPorFecha(fechaId);
        if (todos.isEmpty()) {
            return new VivoResponse(fechaId, null, null, null, List.of());
        }
        int ultima = todos.getLast().getRonda();
        List<VivoResponse.Mesa> mesas = todos.stream().filter(p -> p.getRonda() == ultima)
                .sorted(Comparator.comparing(Partido::getMesa, Comparator.nullsLast(Comparator.naturalOrder())))
                .map(p -> new VivoResponse.Mesa(p.getMesa(), lado(p.getJugadorA(), p.getVidasA(), p.getMarcadorA()),
                        p.getJugadorB() == null ? null : lado(p.getJugadorB(), p.getVidasB(), p.getMarcadorB()),
                        p.isEnJuego(), p.getGanador() == null ? null : p.getGanador().getId(),
                        p.getGamesGanador(), p.getGamesPerdedor(), p.getTurnoAdicional()))
                .toList();
        Partido muestra = todos.getLast();
        return new VivoResponse(fechaId, ultima, muestra.getEtiquetaRonda(), RelojResponse.de(fecha, ultima), mesas);
    }

    // ------------------------------------------------------------------ interno

    private record Mesa(Partido partido, Jugador yo) {
    }

    /** Mi mesa, bloqueada, si todavía está en juego. */
    private Mesa mesaEnJuego(Long usuarioId) {
        Jugador yo = jugadorDe(usuarioId);
        Partido ultimo = partidos.ultimoEnCurso(yo.getId())
                .orElseThrow(() -> new DatoInvalidoException("No estás jugando ninguna fecha."));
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
    private static boolean lado(Partido p, Long jugadorId) {
        if (jugadorId != null && jugadorId.equals(p.getJugadorA().getId())) {
            return true;
        }
        if (jugadorId != null && p.getJugadorB() != null && jugadorId.equals(p.getJugadorB().getId())) {
            return false;
        }
        throw new DatoInvalidoException("Ese jugador no está en tu mesa.");
    }

    private static boolean esCorte(Partido p) {
        Integer suizas = p.getFecha().getRondasSuizas();
        return suizas != null && p.getRonda() > suizas;
    }

    private Jugador jugadorDe(Long usuarioId) {
        Usuario u = usuarioId == null ? null : usuarios.buscarConJugador(usuarioId).orElse(null);
        if (u == null || u.getJugador() == null) {
            throw new SinPermisoException("Necesitás una cuenta de jugador confirmada.");
        }
        Jugador j = u.getJugador();
        while (j.getUnidoA() != null) {
            j = j.getUnidoA();
        }
        return j;
    }

    private static MesaResponse.Lado lado(Jugador j, int vidas, int games) {
        return new MesaResponse.Lado(j.getId(), j.getNombre(), vidas, games);
    }

    private MesaResponse respuesta(Partido p, Jugador yo) {
        boolean soyA = p.getJugadorA().getId().equals(yo.getId());
        MesaResponse.Lado a = lado(p.getJugadorA(), p.getVidasA(), p.getMarcadorA());
        MesaResponse.Lado b = p.getJugadorB() == null ? null : lado(p.getJugadorB(), p.getVidasB(), p.getMarcadorB());
        Jugador rival = soyA ? p.getJugadorB() : p.getJugadorA();
        Fecha fecha = p.getFecha();
        Inscripcion mia = inscripciones.buscar(fecha.getId(), yo.getId()).orElse(null);
        boolean drop = mia != null && mia.getDropEnRonda() != null;
        boolean rivalConCuenta = rival != null && usuarios.buscarPorJugador(rival.getId()).isPresent();
        return new MesaResponse(fecha.getId(), fecha.getTienda().getNombre(), p.getRonda(), p.getEtiquetaRonda(), p.getMesa(),
                p.getId(), soyA ? a : b, soyA ? b : a, rivalConCuenta, p.isEnJuego(),
                p.getGanador() == null ? null : p.getGanador().getId(), p.getGamesGanador(), p.getGamesPerdedor(),
                p.getReportadoPor() == null ? null : nombreDe(p.getReportadoPor()), p.getTurnoAdicional(),
                RelojResponse.de(fecha, p.getRonda()), esCorte(p), !p.isEnJuego() && !drop && fecha.getEstado() == EstadoFecha.EN_CURSO,
                drop);
    }

    /** El jugador que reportó, o "el juez" (no se muestra el usuario de la tienda). */
    private static String nombreDe(Usuario u) {
        return u.esJugador() ? u.getNombre() : "el juez";
    }
}
