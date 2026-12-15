package com.lairen.torneo.service;

import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.Jugador;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Los jugadores unidos (merge): cada cuenta se muestra siempre como su principal, y el principal junta
 * los resultados de todas sus cuentas.
 *
 * @param principal para cada jugador, su principal (él mismo si no está unido a nadie)
 */
record Unidos(Map<Long, Jugador> principal) {

    static Unidos de(List<Jugador> todos) {
        return new Unidos(Jugador.principales(todos));
    }

    Jugador principalDe(long jugadorId) {
        Jugador j = principal.get(jugadorId);
        if (j == null) {
            throw new NoEncontradoException("No existe el jugador " + jugadorId);
        }
        return j;
    }

    /** El principal y todas las cuentas unidas a él. */
    Set<Long> cuentasDe(Jugador jugador) {
        return principal.entrySet().stream()
                .filter(e -> e.getValue().getId().equals(jugador.getId()))
                .map(Map.Entry::getKey)
                .collect(Collectors.toUnmodifiableSet());
    }

    JugadorRef ref(Jugador jugador) {
        Jugador p = principal.getOrDefault(jugador.getId(), jugador);
        return new JugadorRef(p.getId(), p.getNombre());
    }
}
