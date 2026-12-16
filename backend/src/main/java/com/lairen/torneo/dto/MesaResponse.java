package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Jugador;
import java.util.List;
import com.lairen.torneo.entity.Partido;

/**
 * La mesa del jugador en el evento en curso ("Mi mesa").
 *
 * @param rival        null si tiene bye
 * @param ganadorId    con el resultado reportado (null = empate)
 * @param reportadoPor quién reportó (nombre), o null
 * @param corte        true en el top cut: no puede haber empate
 * @param puedeDrop    true si ya tiene resultado y puede dejar el torneo
 * @param drop         true si ya dejó el torneo
 * @param paraGanar    games que gana el match: 1 si se juega a 1, 2 al mejor de 3 (B7)
 * @param listaRival   la deck list del rival durante los 5 minutos de ver el mazo (B9), o null
 * @param sanciones    B13: las que le pusieron en este evento, con el motivo
 */
public record MesaResponse(long eventoId, String tienda, int ronda, String etiqueta, Integer mesa, long partidoId,
                           Lado yo, Lado rival, boolean rivalConCuenta, boolean enJuego, Long ganadorId,
                           Integer gamesGanador, Integer gamesPerdedor, String reportadoPor, Integer turnoAdicional,
                           RelojResponse reloj, boolean corte, boolean puedeDrop, boolean drop, int paraGanar,
                           String listaRival, List<SancionResponse> sanciones) {

    /** Un jugador en la mesa: vidas del game actual y games ganados. */
    public record Lado(long jugadorId, String nombre, int vidas, int games) {

        /** El jugador A (o B) de la mesa en vivo; null si es el B de un bye. */
        public static Lado de(Partido p, boolean deA) {
            Jugador j = deA ? p.getJugadorA() : p.getJugadorB();
            return j == null ? null
                    : new Lado(j.getId(), j.getNombre(), deA ? p.getVidasA() : p.getVidasB(), deA ? p.getMarcadorA() : p.getMarcadorB());
        }
    }
}
