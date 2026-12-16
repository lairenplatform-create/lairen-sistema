package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Evento;
import java.time.Duration;
import java.time.Instant;

/**
 * El reloj de la ronda: 35 minutos de partida y después tiempo adicional de 10 minutos o 6 turnos (lo
 * que llegue primero). Lo larga el juez después de publicar la ronda.
 *
 * @param ahora la hora del servidor, para que el celular corrija si su reloj está corrido
 */
public record RelojResponse(int ronda, Instant inicio, Instant finPartida, Instant finAdicional, Instant ahora) {

    public static final Duration PARTIDA = Duration.ofMinutes(35);
    public static final Duration ADICIONAL = Duration.ofMinutes(10);
    public static final int TURNOS_ADICIONALES = 6;

    /** El reloj de esa ronda, si el juez ya lo largó; null si no. */
    public static RelojResponse de(Evento evento, Integer ronda) {
        if (ronda == null || evento.getRelojInicio() == null || !ronda.equals(evento.getRelojRonda())) {
            return null;
        }
        Instant inicio = evento.getRelojInicio();
        Instant fin = inicio.plus(PARTIDA);
        return new RelojResponse(ronda, inicio, fin, fin.plus(ADICIONAL), Instant.now());
    }
}
