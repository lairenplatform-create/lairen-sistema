package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Un evento en los listados públicos (sin datos internos como quién la cargó).
 *
 * @param provisoria true mientras los resultados pueden cambiar (todavía no definitiva)
 */
public record EventoPublicaResponse(long id, long tiendaId, String tienda, int semana, LocalDate dia,
                                   Instant inicio, EstadoEvento estado, boolean provisoria,
                                   Integer cupo, Integer topCut, Integer rondasSuizas) {

    /** El evento tiene que venir con tienda y semana ya cargadas. */
    public static EventoPublicaResponse de(Evento f) {
        return new EventoPublicaResponse(f.getId(), f.getTienda().getId(), f.getTienda().getNombre(),
                f.getSemana().getNumero(), f.getDia(), f.getInicio(), f.getEstado(), !f.isDefinitiva(),
                f.getCupo(), f.getTopCut(), f.getRondasSuizas());
    }
}
