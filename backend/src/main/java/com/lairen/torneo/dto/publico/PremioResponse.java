package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.PremioEvento;

/**
 * Un premio del puesto {@code desde} al {@code hasta}: "1°: $20.000 en crédito", "5° a 8°: 3 sobres".
 *
 * @param desde   null en uno aparte del juez (un sorteo)
 * @param delJuez B12: lo sumó el juez, aparte de los de la tienda
 * @param jugador en uno aparte, quién lo ganó (null si todavía no se dio)
 */
public record PremioResponse(long id, Integer desde, Integer hasta, String descripcion, boolean delJuez, String jugador) {

    public static PremioResponse de(PremioEvento p) {
        return new PremioResponse(p.getId(), p.getDesde(), p.getHasta(), p.getDescripcion(), p.delJuez(),
                p.getJugador() == null ? null : p.getJugador().getNombre());
    }
}
