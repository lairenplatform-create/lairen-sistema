package com.lairen.torneo.dto;

import com.lairen.torneo.entity.JuezEvento;
import java.time.Instant;

/** B15: un juez asignado a un evento, para el admin y para el propio juez. */
public record JuezEventoResponse(long id, long eventoId, String evento, String tienda, Instant inicio, String juez,
                                 boolean aceptado) {

    public static JuezEventoResponse de(JuezEvento j) {
        var e = j.getEvento();
        return new JuezEventoResponse(j.getId(), e.getId(), e.getNombre(), e.getTienda().getNombre(), e.getInicio(),
                j.getUsuario().nombreParaMostrar(), j.isAceptado());
    }
}
