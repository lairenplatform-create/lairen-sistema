package com.lairen.torneo.suizo;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Random;

/**
 * El top cut: los mejores del suizo en llave (1 contra el último, 2 contra el anteúltimo...) armada
 * para que el 1 y el 2 recién se crucen en la final.
 */
public final class Corte {

    private Corte() {
    }

    /** Cuántos entran al corte: los que eligió la tienda, o los que quedaron si son menos. Null = sin corte. */
    public static Integer tamano(Integer elegido, int jugadores) {
        return elegido == null || jugadores < 2 ? null : (Integer) Math.min(elegido, jugadores);
    }

    /** La llave donde entran todos: la potencia de 2 que sigue (5 → 8); null si no hay ni 2. */
    public static Integer llave(int jugadores) {
        return jugadores < 2 ? null : Integer.highestOneBit(jugadores - 1) << 1;
    }

    /**
     * B20: primera ronda del repechaje, toda al azar: los que tienen bye (los que faltan para llenar la llave) y
     * los cruces. Las mesas quedan en orden de llave: los ganadores se cruzan de a dos en {@link #siguiente}.
     */
    public static List<Mesa> sorteo(List<Long> jugadores, int llave, Random azar) {
        List<Long> mezclados = new ArrayList<>(jugadores);
        Collections.shuffle(mezclados, azar);
        int byes = llave - mezclados.size();
        List<Mesa> mesas = new ArrayList<>();
        for (int i = 0; i < byes; i++) {
            mesas.add(new Mesa(mezclados.get(i), null));
        }
        for (int i = byes; i + 1 < mezclados.size(); i += 2) {
            mesas.add(new Mesa(mezclados.get(i), mezclados.get(i + 1)));
        }
        return mesas;
    }

    /** Cuántas rondas tiene un corte de ese tamaño (Top 8: 3). */
    public static int rondas(int corte) {
        return Integer.numberOfTrailingZeros(corte);
    }

    /** Cómo se llama la ronda del corte según cuántos quedan: "Top 16", "Cuartos", "Semifinal", "Final". */
    public static String etiqueta(int quedan) {
        return switch (quedan) {
            case 2 -> "Final";
            case 4 -> "Semifinal";
            case 8 -> "Cuartos";
            default -> "Top " + quedan;
        };
    }

    /**
     * Primera ronda del corte. Las mesas van en orden de llave: los ganadores de las mesas 1 y 2 se
     * cruzan después, y así. Si no llenan la llave, los primeros pasan directo (sin rival).
     *
     * @param clasificados los del corte, del 1 al último
     */
    public static List<Mesa> primeraRonda(List<Long> clasificados) {
        List<Integer> orden = ordenDeLlave(llave(clasificados.size()));
        List<Mesa> mesas = new ArrayList<>();
        for (int i = 0; i < orden.size(); i += 2) {
            int rival = orden.get(i + 1);
            mesas.add(new Mesa(clasificados.get(orden.get(i) - 1), rival > clasificados.size() ? null : clasificados.get(rival - 1)));
        }
        return mesas;
    }

    /** La ronda siguiente: los ganadores, de a dos en el orden de las mesas. */
    public static List<Mesa> siguiente(List<Long> ganadoresEnOrden) {
        List<Mesa> mesas = new ArrayList<>();
        for (int i = 0; i + 1 < ganadoresEnOrden.size(); i += 2) {
            mesas.add(new Mesa(ganadoresEnOrden.get(i), ganadoresEnOrden.get(i + 1)));
        }
        return mesas;
    }

    /** Siembras en orden de llave: 4 → [1, 4, 2, 3]; 8 → [1, 8, 4, 5, 2, 7, 3, 6]. */
    static List<Integer> ordenDeLlave(int tamano) {
        List<Integer> orden = new ArrayList<>(List.of(1, 2));
        for (int n = 4; n <= tamano; n *= 2) {
            List<Integer> siguiente = new ArrayList<>();
            for (int s : orden) {
                siguiente.add(s);
                siguiente.add(n + 1 - s);
            }
            orden = siguiente;
        }
        return orden;
    }
}
