package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Una fecha en los listados públicos (sin datos internos como quién la cargó).
 *
 * @param provisoria true mientras los resultados pueden cambiar (todavía no definitiva)
 */
public record FechaPublicaResponse(long id, long tiendaId, String tienda, int semana, LocalDate dia,
                                   Instant inicio, EstadoFecha estado, boolean provisoria,
                                   Integer cupo, Integer topCut, Integer rondasSuizas) {

    /** La fecha tiene que venir con tienda y semana ya cargadas. */
    public static FechaPublicaResponse de(Fecha f) {
        return new FechaPublicaResponse(f.getId(), f.getTienda().getId(), f.getTienda().getNombre(),
                f.getSemana().getNumero(), f.getDia(), f.getInicio(), f.getEstado(), !f.isDefinitiva(),
                f.getCupo(), f.getTopCut(), f.getRondasSuizas());
    }
}
