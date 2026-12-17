package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Evento;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Un evento en los listados públicos (sin datos internos como quién la cargó).
 *
 * @param provisoria true mientras los resultados pueden cambiar (todavía no definitiva)
 */
public record EventoPublicaResponse(long id, long tiendaId, String tienda, LocalDate dia,
                                   Instant inicio, EstadoEvento estado, boolean provisoria,
                                   Integer cupo, Integer topCut, Integer rondasSuizas,
                                   TipoEvento tipo, String nombre, int mejorDeSuizo, int mejorDeTop, String formato,
                                   boolean pideLista, Instant listaHasta, boolean verMazo) {

    /** El evento tiene que venir con la tienda ya cargada. */
    public static EventoPublicaResponse de(Evento f) {
        return new EventoPublicaResponse(f.getId(), f.getTienda().getId(), f.getTienda().getNombre(),
                f.getDia(), f.getInicio(), f.getEstado(), !f.isDefinitiva(),
                f.getCupo(), f.getTopCut(), f.getRondasSuizas(), f.getTipo(), f.getNombre(),
                f.getMejorDeSuizo(), f.getMejorDeTop(), f.getFormato(), f.isPideLista(), f.getListaHasta(), f.isVerMazo());
    }
}
