package com.lairen.torneo.dto;

/**
 * La mesa del jugador en la fecha en curso ("Mi mesa").
 *
 * @param rival        null si tiene bye
 * @param ganadorId    con el resultado reportado (null = empate)
 * @param reportadoPor quién reportó (nombre), o null
 * @param corte        true en el top cut: no puede haber empate
 * @param puedeDrop    true si ya tiene resultado y puede dejar el torneo
 * @param drop         true si ya dejó el torneo
 */
public record MesaResponse(long fechaId, String tienda, int ronda, String etiqueta, Integer mesa, long partidoId,
                           Lado yo, Lado rival, boolean rivalConCuenta, boolean enJuego, Long ganadorId,
                           Integer gamesGanador, Integer gamesPerdedor, String reportadoPor, Integer turnoAdicional,
                           RelojResponse reloj, boolean corte, boolean puedeDrop, boolean drop) {

    /** Un jugador en la mesa: vidas del game actual y games ganados. */
    public record Lado(long jugadorId, String nombre, int vidas, int games) {
    }
}
