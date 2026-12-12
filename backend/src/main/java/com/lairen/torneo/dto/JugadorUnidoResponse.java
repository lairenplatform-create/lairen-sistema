package com.lairen.torneo.dto;

import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.Jugador;

/**
 * Una cuenta unida a otra (merge), para el panel de admin: se muestra con su principal y se puede separar.
 *
 * @param id        id de la cuenta unida
 * @param principal jugador al que está unida (el que cuenta en las tablas)
 */
public record JugadorUnidoResponse(long id, String nombre, JugadorRef principal) {

    /** El jugador tiene que venir con unidoA cargado (JugadorRepository.listarUnidos). */
    public static JugadorUnidoResponse de(Jugador j) {
        return new JugadorUnidoResponse(j.getId(), j.getNombre(),
                new JugadorRef(j.getUnidoA().getId(), j.getUnidoA().getNombre()));
    }
}
