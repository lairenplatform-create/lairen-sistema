package com.lairen.torneo.dto.publico;

import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.TipoEvento;
import com.lairen.torneo.entity.Evento;
import java.time.Instant;
import java.time.LocalDate;

/**
 * Un evento en los listados públicos (sin datos internos como quién la cargó).
 *
 * @param anotados   cuántos tienen lugar; solo en el listado y mientras no empezó
 * @param espera     cuántos hay en la lista de espera; igual que anotados
 * @param ligaId     la liga de la que es fecha; null si no es de ninguna
 * @param direccion  dónde se juega, si no es en la tienda
 * @param provisoria true mientras los resultados pueden cambiar (todavía no definitiva)
 */
public record EventoPublicaResponse(long id, long tiendaId, String tienda, LocalDate dia,
                                   Instant inicio, EstadoEvento estado, boolean provisoria,
                                   Integer cupo, Integer topCut, Integer rondasSuizas,
                                   TipoEvento tipo, String nombre, int mejorDeSuizo, int mejorDeTop, String formato,
                                   boolean pideLista, Instant listaHasta, boolean verMazo, Long anotados,
                                   Long espera, Long ligaId, String direccion) {

    /** El evento tiene que venir con la tienda ya cargada. */
    public static EventoPublicaResponse de(Evento f) {
        return de(f, null, null);
    }

    public static EventoPublicaResponse de(Evento f, Long anotados, Long espera) {
        return new EventoPublicaResponse(f.getId(), f.getTienda().getId(), f.getTienda().getNombre(),
                f.getDia(), f.getInicio(), f.getEstado(), !f.isDefinitiva(),
                f.getCupo(), f.getTopCut(), f.getRondasSuizas(), f.getTipo(), f.getNombre(),
                f.getMejorDeSuizo(), f.getMejorDeTop(), f.getFormato(), f.isPideLista(), f.getListaHasta(), f.isVerMazo(), anotados,
                espera, f.getLiga() == null ? null : f.getLiga().getId(), f.getDireccion());
    }
}
