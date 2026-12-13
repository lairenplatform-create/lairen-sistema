package com.lairen.torneo.suizo;

/**
 * Un jugador en el standing del suizo.
 *
 * @param omw % de victorias de los oponentes (mínimo 33 % cada uno)
 * @param gw  % de games ganados (mínimo 33 %)
 * @param ogw % de games ganados de los oponentes
 */
public record FilaSuizo(long jugadorId, int puntos, int victorias, int derrotas, int empates,
                        double omw, double gw, double ogw) {
}
