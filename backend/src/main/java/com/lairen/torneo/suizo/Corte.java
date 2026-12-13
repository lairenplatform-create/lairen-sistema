package com.lairen.torneo.suizo;

import java.util.ArrayList;
import java.util.List;

/**
 * El top cut: los mejores del suizo en llave (1 contra el último, 2 contra el anteúltimo...) armada
 * para que el 1 y el 2 recién se crucen en la final.
 */
public final class Corte {

    private Corte() {
    }

    /** El corte que se puede jugar: el que eligió la tienda, o más chico si no hay tantos jugadores. Null = sin corte. */
    public static Integer tamano(Integer elegido, int jugadores) {
        if (elegido == null) {
            return null;
        }
        int corte = elegido;
        while (corte > jugadores) {
            corte /= 2;
        }
        return corte >= 2 ? corte : null;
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
     * cruzan después, y así.
     *
     * @param clasificados los del corte, del 1 al último
     */
    public static List<Mesa> primeraRonda(List<Long> clasificados) {
        List<Integer> orden = ordenDeLlave(clasificados.size());
        List<Mesa> mesas = new ArrayList<>();
        for (int i = 0; i < orden.size(); i += 2) {
            mesas.add(new Mesa(clasificados.get(orden.get(i) - 1), clasificados.get(orden.get(i + 1) - 1)));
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
