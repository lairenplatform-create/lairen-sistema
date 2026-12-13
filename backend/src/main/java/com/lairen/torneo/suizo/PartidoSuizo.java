package com.lairen.torneo.suizo;

/**
 * Un partido para calcular el standing y emparejar, sin entidades.
 *
 * @param b             null = bye
 * @param ganador       null = empate (o sin resultado, ver enJuego)
 * @param gamesGanador  games del ganador (o de cada uno en un empate); null si no se cargaron
 * @param gamesPerdedor games del perdedor; null si no se cargaron
 */
public record PartidoSuizo(int ronda, long a, Long b, Long ganador, Integer gamesGanador, Integer gamesPerdedor,
                           boolean enJuego) {

    public boolean esBye() {
        return b == null;
    }

    public boolean juega(long jugador) {
        return a == jugador || (b != null && b == jugador);
    }

    public long rivalDe(long jugador) {
        return a == jugador ? b : a;
    }
}
