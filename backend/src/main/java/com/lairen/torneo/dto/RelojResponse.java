package com.lairen.torneo.dto;

import com.lairen.torneo.entity.Evento;
import java.time.Duration;
import java.time.Instant;

/**
 * El reloj de la ronda: 35 minutos de partida y después tiempo adicional de 10 minutos o 6 turnos (lo
 * que llegue primero). Lo larga el juez después de publicar la ronda. B9: si el evento lo elige, antes
 * van 5 minutos para ver el mazo del rival y sidear; en el top no hay límite y el reloj cuenta para arriba.
 *
 * @param finPartida   null en el top: sin tiempo límite
 * @param finAdicional null en el top
 * @param ahora        la hora del servidor, para que el celular corrija si su reloj está corrido
 * @param finMazo      cuándo terminan los 5 minutos de ver el mazo rival; null si el evento no los tiene
 * @param pausa        desde cuándo está en pausa; null si corre
 */
public record RelojResponse(int ronda, Instant inicio, Instant finPartida, Instant finAdicional, Instant ahora,
                            Instant finMazo, Instant pausa) {

    public static final Duration VER_MAZO = Duration.ofMinutes(5);
    public static final Duration PARTIDA = Duration.ofMinutes(35);
    public static final Duration ADICIONAL = Duration.ofMinutes(10);
    public static final int TURNOS_ADICIONALES = 6;

    /** El reloj de esa ronda, si el juez ya lo largó; null si no. */
    public static RelojResponse de(Evento evento, Integer ronda) {
        if (ronda == null || evento.getRelojInicio() == null || !ronda.equals(evento.getRelojRonda())) {
            return null;
        }
        Instant inicio = evento.getRelojInicio();
        Instant finMazo = evento.isVerMazo() ? inicio.plus(VER_MAZO) : null;
        boolean corte = evento.getRondasSuizas() != null && ronda > evento.getRondasSuizas();
        Instant fin = corte ? null : (finMazo == null ? inicio : finMazo).plus(PARTIDA);
        return new RelojResponse(ronda, inicio, fin, fin == null ? null : fin.plus(ADICIONAL), Instant.now(), finMazo,
                evento.getRelojPausa());
    }

    /** El mismo reloj con la hora de ahora: lo guardado unos segundos atrasaría el del celular. */
    public RelojResponse alDia() {
        return new RelojResponse(ronda, inicio, finPartida, finAdicional, Instant.now(), finMazo, pausa);
    }

    /** true durante los 5 minutos de ver el mazo del rival. */
    public boolean viendoMazo() {
        return finMazo != null && (pausa == null ? ahora : pausa).isBefore(finMazo);
    }
}
