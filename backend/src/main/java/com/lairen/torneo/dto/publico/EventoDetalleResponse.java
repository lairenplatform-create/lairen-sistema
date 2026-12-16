package com.lairen.torneo.dto.publico;

import java.math.BigDecimal;
import java.util.List;

/**
 * Un evento con su standing y sus rondas (vista "en vivo" si está en curso).
 *
 * @param rondaActual número de la última ronda con partidos (null si todavía no hay)
 * @param premios     los premios por puesto que cargó la tienda (vacío si no cargó)
 */
public record EventoDetalleResponse(EventoPublicaResponse evento, Integer rondaActual, List<FilaStanding> standing,
                                   List<Ronda> rondas, List<PremioResponse> premios) {

    /**
     * @param datoOponente % de victorias de los oponentes, OMW% (0 a 1)
     * @param record       récord en este evento
     */
    public record FilaStanding(int posicion, JugadorRef jugador, int puntos, BigDecimal datoOponente, Balance record,
                               String subtipos, List<String> premios, boolean descalificado) {
    }

    /** @param etiqueta cómo se muestra: "1", "2"... o "Top 8", "Final" */
    public record Ronda(int ronda, String etiqueta, List<PartidoResponse> partidos) {
    }
}
