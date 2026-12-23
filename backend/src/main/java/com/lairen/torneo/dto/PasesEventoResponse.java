package com.lairen.torneo.dto;

import com.lairen.torneo.entity.DestinoPase;
import com.lairen.torneo.entity.TipoEvento;
import java.util.List;

/**
 * B21: los pases al Nacional de un regional o una Winter/Summer Cup terminados: cuántos da (según los que jugaron) y a
 * quiénes van, en el orden final con cascada y sin descalificados. Los confirma la tienda o el admin. B23: temporada es el Nacional
 * para el que cuentan (el Nacional da pases al siguiente: campeón y subcampeón). B24: destino dice a qué dan pase.
 * yaTenian: los que quedaron más arriba pero ya tenían pase, así que fue al siguiente.
 */
public record PasesEventoResponse(long eventoId, String evento, String tienda, TipoEvento tipo, int jugaron, int cupos,
                                  List<Propuesto> propuestos, boolean confirmados,
                                  int temporada, DestinoPase destino, List<String> yaTenian) {

    public record Propuesto(int posicion, long jugadorId, String nombre) {
    }
}
