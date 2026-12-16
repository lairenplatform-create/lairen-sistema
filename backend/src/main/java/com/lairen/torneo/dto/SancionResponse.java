package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Sancion;
import com.lairen.torneo.entity.TipoSancion;

/**
 * B13: una sanción, para el juez, la tienda, el admin y el propio jugador.
 *
 * @param ronda la ronda de la mesa que perdió; null en una advertencia o si no tenía mesa
 */
public record SancionResponse(long id, long inscripcionId, String jugador, TipoSancion tipo, String texto,
                              String motivo, Integer ronda) {

    public static SancionResponse de(Sancion s) {
        return new SancionResponse(s.getId(), s.getInscripcion().getId(), s.getInscripcion().getJugador().getNombre(),
                s.getTipo(), s.getTipo().texto(), s.getMotivo(), s.getPartido() == null ? null : s.getPartido().getRonda());
    }
}
