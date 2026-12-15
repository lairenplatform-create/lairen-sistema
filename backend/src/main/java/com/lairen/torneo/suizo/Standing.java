package com.lairen.torneo.suizo;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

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
        Map<Long, Acumulado> datos = new HashMap<>();
        jugadores.forEach(j -> datos.put(j, new Acumulado()));
        partidos.stream().filter(p -> !p.enJuego()).forEach(p -> sumar(datos, p));

        Map<Long, Double> mw = new HashMap<>();
        Map<Long, Double> gw = new HashMap<>();
        datos.forEach((j, d) -> {
            mw.put(j, d.mw());
            gw.put(j, d.gw());
        });

        List<FilaSuizo> filas = new ArrayList<>();
        for (long j : jugadores) {
            Acumulado d = datos.get(j);
            double omw = d.rivales.stream().mapToDouble(r -> mw.getOrDefault(r, MINIMO)).average().orElse(0);
            double ogw = d.rivales.stream().mapToDouble(r -> gw.getOrDefault(r, MINIMO)).average().orElse(0);
            filas.add(new FilaSuizo(j, d.puntos, d.victorias, d.derrotas, d.empates, omw,
                    d.gamesJugados == 0 ? 0 : d.gw(), ogw));
        }
        filas.sort(ORDEN);
        return filas;
    }

    /** Suma un partido con resultado a los dos jugadores. */
    private static void sumar(Map<Long, Acumulado> datos, PartidoSuizo p) {
        if (p.esBye()) {
            con(datos, p.a(), a -> a.victoria(2, 0));
            return;
        }
        con(datos, p.a(), a -> a.rivales.add(p.b()));
        con(datos, p.b(), b -> b.rivales.add(p.a()));
        if (p.ganador() == null) {
            int g = p.gamesGanador() == null ? 1 : p.gamesGanador();
            con(datos, p.a(), a -> a.empate(g));
            con(datos, p.b(), b -> b.empate(g));
            return;
        }
        int gg = p.gamesGanador() == null ? 2 : p.gamesGanador();
        int gp = p.gamesPerdedor() == null ? 0 : p.gamesPerdedor();
        con(datos, p.ganador(), g -> g.victoria(gg, gp));
        con(datos, p.rivalDe(p.ganador()), d -> d.derrota(gp, gg));
    }

    /** Hace algo con lo del jugador, si está entre los jugadores pedidos. */
    private static void con(Map<Long, Acumulado> datos, long jugador, Consumer<Acumulado> accion) {
        Acumulado a = datos.get(jugador);
        if (a != null) {
            accion.accept(a);
        }
    }

    /** Lo que lleva un jugador en el suizo. */
    private static final class Acumulado {

        int puntos;
        int partidos;
        int gamesGanados;
        int gamesJugados;
        int victorias;
        int derrotas;
        int empates;
        final List<Long> rivales = new ArrayList<>();

        void victoria(int ganados, int perdidos) {
            puntos += 3;
            victorias++;
            jugo(ganados, ganados + perdidos);
        }

        void derrota(int ganados, int perdidos) {
            derrotas++;
            jugo(ganados, ganados + perdidos);
        }

        void empate(int games) {
            puntos += 1;
            empates++;
            jugo(games, games * 2);
        }

        private void jugo(int ganados, int jugados) {
            partidos++;
            gamesGanados += ganados;
            gamesJugados += jugados;
        }

        /** % de partidos ganados, como mínimo 33 %. */
        double mw() {
            return partidos == 0 ? MINIMO : Math.max(MINIMO, puntos / (3.0 * partidos));
        }

        /** % de games ganados, como mínimo 33 %. */
        double gw() {
            return gamesJugados == 0 ? MINIMO : Math.max(MINIMO, (double) gamesGanados / gamesJugados);
        }
    }
}
