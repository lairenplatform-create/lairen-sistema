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

    /** Para mostrarlo: con los partidos de la última ronda y del top, que es lo que se ve al entrar. */
    public EventoDetalleResponse sinRondasViejas() {
        return new EventoDetalleResponse(evento, rondaActual, standing, rondas.stream()
                .map(r -> r.delTop() || rondaActual.equals(r.ronda()) ? r : new Ronda(r.ronda(), r.etiqueta(), List.of())).toList(), premios);
    }

    /** Esa ronda, y de cada una solo los partidos de ese jugador; los dos filtros son opcionales. */
    public List<Ronda> rondasCon(Integer ronda, Long jugador) {
        return rondas.stream().filter(r -> ronda == null || ronda == r.ronda())
                .map(r -> jugador == null ? r : new Ronda(r.ronda(), r.etiqueta(), r.partidos().stream().filter(p -> juega(p, jugador)).toList()))
                .toList();
    }

    private static boolean juega(PartidoResponse p, long jugador) {
        return p.jugadorA().id() == jugador || p.jugadorB() != null && p.jugadorB().id() == jugador;
    }

    /**
     * @param datoOponente % de victorias de los oponentes, OMW% (0 a 1)
     * @param record       récord en este evento
     */
    public record FilaStanding(int posicion, JugadorRef jugador, int puntos, BigDecimal datoOponente, Balance record,
                               String subtipos, List<String> premios, boolean descalificado) {
    }

    /** @param etiqueta cómo se muestra: "1", "2"... o "Top 8", "Final" */
    public record Ronda(int ronda, String etiqueta, List<PartidoResponse> partidos) {

        /** Las del top tienen nombre; las suizas, número. */
        boolean delTop() {
            return !etiqueta.matches("[0-9]+");
        }
    }
}
