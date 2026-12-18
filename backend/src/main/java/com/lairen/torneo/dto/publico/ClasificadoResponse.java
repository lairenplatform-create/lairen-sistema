package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.OrigenPase;
import com.lairen.torneo.entity.PaseNacional;
import java.time.Instant;

/** B22: un pase al Nacional, para la lista pública de clasificados. */
public record ClasificadoResponse(long jugadorId, String jugador, OrigenPase origen, String motivo, Instant creadoEn) {

    public static ClasificadoResponse de(PaseNacional p) {
        return new ClasificadoResponse(p.getJugador().principal().getId(), p.getJugador().principal().getNombre(), p.getOrigen(),
                p.getMotivo(), p.getCreadoEn());
    }
}
