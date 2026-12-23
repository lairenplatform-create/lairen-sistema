package com.lairen.torneo.dto;

import com.lairen.torneo.entity.ResultadoEvento;
import java.time.LocalDate;

/** Un evento que jugó alguien y cómo salió, para que el admin compare historiales. */
public record Jugado(long eventoId, String evento, LocalDate dia, int puesto) {

    public static Jugado de(ResultadoEvento r) {
        return new Jugado(r.getEvento().getId(), r.getEvento().getNombre(), r.getEvento().getDia(), r.getPosicion());
    }
}
