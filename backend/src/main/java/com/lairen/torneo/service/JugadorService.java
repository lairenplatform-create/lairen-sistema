package com.lairen.torneo.service;

import com.lairen.torneo.dto.JugadorResponse;
import com.lairen.torneo.dto.JugadorUnidoResponse;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PedidoHistorialRepository;
import java.util.List;
import java.util.Optional;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Unir y separar registros de jugador (RF-06). Unir no borra nada: solo marca "unidoA", y las
 * tablas (que se calculan al vuelo) cuentan al registro como su principal.
 *
 * Nunca hay cadenas: siempre se une al principal final, y los que estaban unidos al origen
 * pasan a estar unidos al principal.
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class JugadorService {

    private final JugadorRepository jugadores;
    private final PedidoHistorialRepository pedidos;

    public JugadorResponse unir(long origenId, long destinoId) {
        Jugador origen = jugador(origenId);
        Jugador principal = jugador(destinoId).principal();
        if (principal.equals(origen)) {
            throw new DatoInvalidoException("No se puede unir un jugador consigo mismo");
        }
        eventoEnComun(origen, principal).ifPresent(f -> {
            throw new DatoInvalidoException("%s y %s jugaron los dos %s: no pueden ser la misma persona."
                    .formatted(origen.getNombre(), principal.getNombre(), f.getNombre()));
        });

        origen.setUnidoA(principal);
        for (Jugador unido : jugadores.listarUnidosA(origen.getId())) {
            unido.setUnidoA(principal);
        }
        pedidos.borrarResuelto(origenId, destinoId);
        log.info("Jugador {} ({}) unido a {} ({})", origen.getId(), origen.getNombre(),
                principal.getId(), principal.getNombre());
        return JugadorResponse.de(origen);
    }

    public JugadorResponse separar(long jugadorId) {
        Jugador jugador = jugador(jugadorId);
        if (jugador.getUnidoA() == null) {
            throw new DatoInvalidoException("El jugador " + jugadorId + " no está unido a nadie");
        }
        jugador.setUnidoA(null);
        log.info("Jugador {} ({}) separado", jugador.getId(), jugador.getNombre());
        return JugadorResponse.de(jugador);
    }

    /** Un evento que jugaron los dos: entonces no son la misma persona. */
    @Transactional(readOnly = true)
    public Optional<Evento> eventoEnComun(Jugador uno, Jugador otro) {
        return jugadores.eventoEnComun(conSusUnidos(uno), conSusUnidos(otro));
    }

    /** Las cuentas unidas a otra, para poder separarlas desde el panel. */
    @Transactional(readOnly = true)
    public List<JugadorUnidoResponse> unidos() {
        return jugadores.listarUnidos().stream().map(JugadorUnidoResponse::de).toList();
    }

    /** El jugador y los que ya están unidos a él (unir los deja a todos colgando del principal). */
    List<Long> conSusUnidos(Jugador jugador) {
        return Stream.concat(Stream.of(jugador), jugadores.listarUnidosA(jugador.getId()).stream())
                .map(Jugador::getId).toList();
    }

    private Jugador jugador(long id) {
        return jugadores.buscarPorId(id).orElseThrow(() -> new NoEncontradoException("No existe el jugador " + id));
    }
}
