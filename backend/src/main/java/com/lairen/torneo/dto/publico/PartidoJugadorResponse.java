package com.lairen.torneo.dto.publico;

import java.time.LocalDate;

/**
 * Un enfrentamiento visto desde un jugador (perfil y cara a cara).
 *
 * @param rival          null si fue bye
 * @param gamesAFavor    games que ganó el jugador (null si no aplica)
 * @param gamesEnContra  games que ganó el rival
 */
public record PartidoJugadorResponse(long eventoId, long tiendaId, String tienda, int ronda,
                                     String etiquetaRonda, Integer mesa, JugadorRef rival,
                                     ResultadoPartido resultado, Integer gamesAFavor, Integer gamesEnContra,
                                     String nombre, LocalDate dia) {
}
