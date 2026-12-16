package com.lairen.torneo.dto;

import com.lairen.torneo.dto.publico.JugadorRef;
import java.math.BigDecimal;
import java.util.List;

/**
 * Las rondas de un evento, como las ve el juez o la tienda.
 *
 * @param siguiente  qué toca: GENERAR (armar la ronda {@code etiquetaSiguiente}), BORRADOR (revisar y
 *                   publicar), ESPERANDO_RESULTADOS, TERMINAR o TERMINADA
 * @param aviso      algo para mostrarle al juez (corte más chico, empate en el corte...), o null
 * @param jugadores  los que juegan, en el orden del standing
 * @param sanciones  B13: las del evento, de la primera a la última
 */
public record RondasResponse(EventoResponse evento, String siguiente, String etiquetaSiguiente, String aviso,
                             int rondasSuizasJugadas, List<Ronda> rondas, Borrador borrador,
                             List<Jugador> jugadores, RelojResponse reloj, List<SancionResponse> sanciones) {

    /**
     * Una mesa: b null = bye; ganadorId null con enJuego false = empate. En el borrador, partidoId y los
     * games son null.
     *
     * @param gamesA        games del jugador A en el resultado reportado (o los que lleva en vivo)
     * @param reportadoPor  quién reportó el resultado (jugador o "el juez"), o null
     */
    public record Mesa(Integer mesa, JugadorRef a, JugadorRef b, Long ganadorId, boolean enJuego, Long partidoId,
                       Integer gamesA, Integer gamesB, String reportadoPor) {
    }

    public record Ronda(int ronda, String etiqueta, List<Mesa> mesas) {
    }

    /** @param repetidas cruces que ya se jugaron antes en el evento ("Ana vs Beto") */
    public record Borrador(int ronda, String etiqueta, List<Mesa> mesas, List<String> repetidas) {
    }

    /** @param dropEnRonda dejó después de esa ronda; null si sigue */
    public record Jugador(long inscripcionId, long jugadorId, String nombre, int posicion, int puntos,
                          int victorias, int derrotas, int empates, BigDecimal omw, Integer dropEnRonda) {
    }
}
