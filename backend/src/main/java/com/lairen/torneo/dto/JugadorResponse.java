package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Jugador;

/**
 * Un jugador, como lo devuelven los endpoints de admin.
 *
 * @param unidoAId id del jugador principal si este registro está unido a otro, o null
 */
public record JugadorResponse(long id, String nombre, Long unidoAId) {

    public static JugadorResponse de(Jugador j) {
        return new JugadorResponse(j.getId(), j.getNombre(),
                j.getUnidoA() == null ? null : j.getUnidoA().getId());
    }
}
