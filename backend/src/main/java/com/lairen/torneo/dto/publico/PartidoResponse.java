package com.lairen.torneo.dto.publico;

/**
 * Un partido de un evento, para la vista del evento (en vivo o terminado).
 *
 * @param mesa          número de mesa (null en un bye)
 * @param jugadorB      null si fue bye
 * @param ganadorId     null si fue empate o sigue en juego
 * @param resultado     desde el punto de vista del jugador A
 * @param gamesGanador  null si no aplica (empate, bye, en juego)
 */
public record PartidoResponse(Integer mesa, JugadorRef jugadorA, JugadorRef jugadorB, Long ganadorId,
                              ResultadoPartido resultado, Integer gamesGanador, Integer gamesPerdedor) {
}
