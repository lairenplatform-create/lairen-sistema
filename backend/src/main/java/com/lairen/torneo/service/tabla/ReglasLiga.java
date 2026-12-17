package com.lairen.torneo.service.tabla;

import java.util.List;

/**
 * B16: las reglas de una liga. 0 = esa regla no se usa (salvo los puntos por partida, que siempre están).
 *
 * @param descartes   cuántas peores fechas no cuentan (faltar vale 0 y se descarta primero)
 * @param asistencia  puntos por jugar la fecha
 * @param extraGanador puntos extra para el primero de la fecha
 */
public record ReglasLiga(int victoria, int empate, int derrota, int descartes, int asistencia, int extraGanador) {

    /** Lo que suma el jugador en una fecha, con las partidas del suizo de esa fecha (el bye es victoria). */
    public int puntos(long jugadorId, List<PartidoParaTabla> suizo, int posicion) {
        int total = asistencia + (posicion == 1 ? extraGanador : 0);
        for (PartidoParaTabla p : suizo) {
            boolean juega = p.jugadorA() == jugadorId || (p.jugadorB() != null && p.jugadorB().longValue() == jugadorId);
            if (!juega) {
                continue;
            }
            if (p.ganador() == null) {
                total += empate;
            } else {
                total += p.ganador().longValue() == jugadorId ? victoria : derrota;
            }
        }
        return total;
    }
}
