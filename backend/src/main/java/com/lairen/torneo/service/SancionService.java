package com.lairen.torneo.service;

import com.lairen.torneo.dto.RondasResponse;
import com.lairen.torneo.dto.SancionRequest;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.Sancion;
import com.lairen.torneo.entity.TipoSancion;
import com.lairen.torneo.repository.SancionRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * B13: sanciones del juez con el evento en curso. "Pierde la partida": el rival gana su mesa de la ronda en
 * juego. Descalificación: además deja de jugar (drop) y no se lleva premios. Al sacarla, todo vuelve atrás,
 * mientras esa ronda siga siendo la última.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class SancionService {

    private final RondaService rondas;
    private final SancionRepository sanciones;
    private final UsuarioRepository usuarios;

    public RondasResponse sancionar(Long usuarioId, long eventoId, SancionRequest pedido) {
        Evento evento = rondas.enCurso(usuarioId, eventoId);
        SituacionEvento s = rondas.situacion(evento);
        Inscripcion inscripcion = s.inscriptos.stream().filter(i -> i.getId().equals(pedido.inscripcionId())).findFirst()
                .orElseThrow(() -> new NoEncontradoException("Esa persona no juega este evento."));
        TipoSancion tipo = pedido.tipo();
        if (tipo.pierdeLaMesa() && !s.borrador.isEmpty()) {
            throw new DatoInvalidoException("Hay una ronda en borrador: publicala o descartala antes de sancionar.");
        }
        if (tipo == TipoSancion.DESCALIFICACION && descalificado(eventoId, inscripcion)) {
            throw new DatoInvalidoException("Ya está descalificado.");
        }
        Sancion sancion = new Sancion(evento, inscripcion, tipo, pedido.motivo().strip(), usuarios.referencia(usuarioId),
                s.rondasPublicadas);
        Optional<Partido> mesa = tipo.pierdeLaMesa() ? mesaEnJuego(s, inscripcion.getJugador()) : Optional.empty();
        if (tipo == TipoSancion.PIERDE_PARTIDA && mesa.isEmpty()) {
            throw new DatoInvalidoException("No tiene mesa con rival en la ronda en juego.");
        }
        mesa.ifPresent(p -> {
            sancion.pierde(p);
            Resultados.ganaElRival(p, inscripcion.getJugador(), sancion.getCargadaPor());
        });
        if (tipo == TipoSancion.DESCALIFICACION) {
            inscripcion.setDropEnRonda(s.rondasPublicadas);
        }
        sanciones.guardar(sancion);
        log.info("Evento {}: {} a {}", eventoId, tipo.texto(), inscripcion.getJugador().getNombre());
        return rondas.recalcularYResponder(evento);
    }

    public RondasResponse sacar(Long usuarioId, long eventoId, long sancionId) {
        Evento evento = rondas.enCurso(usuarioId, eventoId);
        SituacionEvento s = rondas.situacion(evento);
        Sancion sancion = sanciones.buscarPorId(sancionId).filter(x -> x.getEvento().getId() == eventoId)
                .orElseThrow(() -> new NoEncontradoException("Esa sanción no es de este evento."));
        if (sancion.getPartido() != null) {
            if (!s.borrador.isEmpty() || sancion.getPartido().getRonda() != s.partidos.getLast().getRonda()) {
                throw new DatoInvalidoException("Esa ronda ya tiene la siguiente armada: la sanción ya no se puede sacar.");
            }
            sancion.devolverMesa();
        }
        if (sancion.getTipo() == TipoSancion.DESCALIFICACION) {
            sancion.getInscripcion().setDropEnRonda(sancion.getAntesDropEnRonda());
        }
        sanciones.borrar(sancion);
        log.info("Evento {}: se sacó {} a {}", eventoId, sancion.getTipo().texto(), sancion.getInscripcion().getJugador().getNombre());
        return rondas.recalcularYResponder(evento);
    }

    private boolean descalificado(long eventoId, Inscripcion inscripcion) {
        return sanciones.listarPorEvento(eventoId).stream()
                .anyMatch(x -> x.getTipo() == TipoSancion.DESCALIFICACION && x.getInscripcion().equals(inscripcion));
    }

    /** Su mesa con rival en la última ronda publicada. */
    private static Optional<Partido> mesaEnJuego(SituacionEvento s, Jugador jugador) {
        if (s.partidos.isEmpty()) {
            return Optional.empty();
        }
        int ultima = s.partidos.getLast().getRonda();
        return s.partidos.stream().filter(p -> p.getRonda() == ultima && !p.esBye()
                && (jugador.getId().equals(p.getJugadorA().getId()) || jugador.getId().equals(p.getJugadorB().getId()))).findFirst();
    }
}
