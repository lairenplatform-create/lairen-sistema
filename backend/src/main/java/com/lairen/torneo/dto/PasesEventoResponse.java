package com.lairen.torneo.dto;

import com.lairen.torneo.entity.TipoEvento;
import java.util.List;

/**
 * B21: los pases al Nacional de un regional o una Winter/Summer Cup terminados: cuántos da (según los que jugaron) y a
 * quiénes van, en el orden final con cascada y sin descalificados. Los confirma el admin.
 */
public record PasesEventoResponse(long eventoId, String evento, String tienda, TipoEvento tipo, int jugaron, int cupos,
                                  List<Propuesto> propuestos, boolean confirmados) {

    public record Propuesto(int posicion, long jugadorId, String nombre) {
    }
}
