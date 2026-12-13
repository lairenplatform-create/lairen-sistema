package com.lairen.torneo.suizo;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Standing del suizo, como en las reglas de torneo de Magic: 3 puntos la victoria, 1 el empate, el
 * bye vale una victoria 2-0. Desempates: OMW% (cada oponente cuenta como mínimo 33 %), GW% (mínimo
 * 33 %) y OGW%. Los partidos sin resultado no cuentan. Si no se cargaron los games, una victoria
 * cuenta 2-0 y un empate 1-1.
 */
public final class Standing {

    static final double MINIMO = 1.0 / 3;

    private Standing() {
    }

    public static final Comparator<FilaSuizo> ORDEN = Comparator.comparingInt(FilaSuizo::puntos).reversed()
            .thenComparing(Comparator.comparingDouble(FilaSuizo::omw).reversed())
            .thenComparing(Comparator.comparingDouble(FilaSuizo::gw).reversed())
            .thenComparing(Comparator.comparingDouble(FilaSuizo::ogw).reversed())
            .thenComparingLong(FilaSuizo::jugadorId);

    /** Los jugadores en orden (del primero al último). */
    public static List<FilaSuizo> calcular(Collection<Long> jugadores, List<PartidoSuizo> partidos) {
        Map<Long, int[]> datos = new HashMap<>(); // puntos, jugados, games ganados, games jugados, V, D, E
        Map<Long, List<Long>> rivales = new HashMap<>();
        for (long j : jugadores) {
            datos.put(j, new int[7]);
            rivales.put(j, new ArrayList<>());
        }
        for (PartidoSuizo p : partidos) {
            if (p.enJuego()) {
                continue;
            }
            if (p.esBye()) {
                sumar(datos, p.a(), 3, 2, 2, 0);
                continue;
            }
            rivales.computeIfAbsent(p.a(), k -> new ArrayList<>()).add(p.b());
            rivales.computeIfAbsent(p.b(), k -> new ArrayList<>()).add(p.a());
            if (p.ganador() == null) {
                int g = p.gamesGanador() == null ? 1 : p.gamesGanador();
                sumar(datos, p.a(), 1, g, g * 2, 2);
                sumar(datos, p.b(), 1, g, g * 2, 2);
            } else {
                long perdedor = p.rivalDe(p.ganador());
                int gg = p.gamesGanador() == null ? 2 : p.gamesGanador();
                int gp = p.gamesPerdedor() == null ? 0 : p.gamesPerdedor();
                sumar(datos, p.ganador(), 3, gg, gg + gp, 0);
                sumar(datos, perdedor, 0, gp, gg + gp, 1);
            }
        }

        Map<Long, Double> mw = new HashMap<>();
        Map<Long, Double> gw = new HashMap<>();
        datos.forEach((j, d) -> {
            mw.put(j, d[1] == 0 ? MINIMO : Math.max(MINIMO, d[0] / (3.0 * d[1])));
            gw.put(j, d[3] == 0 ? MINIMO : Math.max(MINIMO, (double) d[2] / d[3]));
        });

        List<FilaSuizo> filas = new ArrayList<>();
        for (long j : jugadores) {
            int[] d = datos.get(j);
            List<Long> rs = rivales.getOrDefault(j, List.of());
            double omw = rs.stream().mapToDouble(r -> mw.getOrDefault(r, MINIMO)).average().orElse(0);
            double ogw = rs.stream().mapToDouble(r -> gw.getOrDefault(r, MINIMO)).average().orElse(0);
            filas.add(new FilaSuizo(j, d[0], d[4], d[5], d[6], omw, d[3] == 0 ? 0 : gw.get(j), ogw));
        }
        filas.sort(ORDEN);
        return filas;
    }

    /** @param resultado 0 victoria, 1 derrota, 2 empate */
    private static void sumar(Map<Long, int[]> datos, long jugador, int puntos, int gamesGanados, int gamesJugados,
                              int resultado) {
        int[] d = datos.get(jugador);
        if (d == null) {
            return; // no está entre los jugadores pedidos
        }
        d[0] += puntos;
        d[1] += 1;
        d[2] += gamesGanados;
        d[3] += gamesJugados;
        d[4 + resultado] += 1;
    }
}
