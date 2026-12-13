package com.lairen.torneo.suizo;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.Set;

/**
 * Arma una ronda suiza.
 *
 * - Ronda 1: al azar. Después, en orden de standing: cada uno juega contra el más cercano en la tabla
 *   con el que todavía no jugó (los de arriba se emparejan primero).
 * - Si son impares, el bye va al último del standing que todavía no tuvo bye (en la ronda 1, a uno al azar).
 * - Si no hay forma de armar la ronda sin repetir rivales, repite lo mínimo y devuelve cuáles se repiten.
 */
public final class Emparejador {

    /** Corte para no colgarse buscando con muchos jugadores: después prueba con un rival repetido más. */
    private static final int LIMITE_PASOS = 200_000;

    private Emparejador() {
    }

    public record Ronda(List<Mesa> mesas, List<Mesa> repetidas) {
    }

    /**
     * @param orden    los que juegan, del primero al último del standing (en la ronda 1 da igual)
     * @param rivales  con quién jugó ya cada uno
     * @param conBye   los que ya tuvieron bye
     * @param primera  true en la ronda 1 (al azar)
     */
    public static Ronda armar(List<Long> orden, Map<Long, Set<Long>> rivales, Set<Long> conBye, boolean primera,
                              Random azar) {
        List<Long> jugadores = new ArrayList<>(orden);
        if (primera) {
            Collections.shuffle(jugadores, azar);
        }
        Long bye = null;
        if (jugadores.size() % 2 == 1) {
            bye = jugadores.reversed().stream().filter(j -> !conBye.contains(j)).findFirst().orElse(jugadores.getLast());
            jugadores.remove(bye);
        }

        List<long[]> pares = null;
        for (int permitidas = 0; pares == null; permitidas++) {
            pares = buscar(jugadores, rivales, permitidas);
            if (permitidas > jugadores.size()) {
                pares = codicioso(jugadores);
            }
        }

        List<Mesa> mesas = new ArrayList<>();
        List<Mesa> repetidas = new ArrayList<>();
        for (long[] par : pares) {
            Mesa m = new Mesa(par[0], par[1]);
            mesas.add(m);
            if (jugaron(rivales, par[0], par[1])) {
                repetidas.add(m);
            }
        }
        if (bye != null) {
            mesas.add(new Mesa(bye, null));
        }
        return new Ronda(mesas, repetidas);
    }

    /** Búsqueda con vuelta atrás, permitiendo como mucho {@code permitidas} rivales repetidos. */
    private static List<long[]> buscar(List<Long> jugadores, Map<Long, Set<Long>> rivales, int permitidas) {
        List<long[]> pares = new ArrayList<>();
        int[] pasos = {0};
        boolean ok = buscar(new ArrayList<>(jugadores), rivales, permitidas, pares, pasos);
        return ok ? pares : null;
    }

    private static boolean buscar(List<Long> libres, Map<Long, Set<Long>> rivales, int permitidas,
                                  List<long[]> pares, int[] pasos) {
        if (libres.isEmpty()) {
            return true;
        }
        if (++pasos[0] > LIMITE_PASOS) {
            return false;
        }
        long primero = libres.getFirst();
        for (int i = 1; i < libres.size(); i++) {
            long rival = libres.get(i);
            boolean repetido = jugaron(rivales, primero, rival);
            if (repetido && permitidas == 0) {
                continue;
            }
            List<Long> resto = new ArrayList<>(libres);
            resto.remove(i);
            resto.removeFirst();
            pares.add(new long[] {primero, rival});
            if (buscar(resto, rivales, repetido ? permitidas - 1 : permitidas, pares, pasos)) {
                return true;
            }
            pares.removeLast();
        }
        return false;
    }

    /** Último recurso: de a dos en orden. */
    private static List<long[]> codicioso(List<Long> jugadores) {
        List<long[]> pares = new ArrayList<>();
        for (int i = 0; i + 1 < jugadores.size(); i += 2) {
            pares.add(new long[] {jugadores.get(i), jugadores.get(i + 1)});
        }
        return pares;
    }

    static boolean jugaron(Map<Long, Set<Long>> rivales, long a, long b) {
        return rivales.getOrDefault(a, new HashSet<>()).contains(b);
    }

    /** Las rondas suizas que se proponen según cuántos juegan. */
    public static int rondasPropuestas(int jugadores) {
        if (jugadores <= 8) {
            return 3;
        }
        if (jugadores <= 16) {
            return 4;
        }
        if (jugadores <= 32) {
            return 5;
        }
        if (jugadores <= 64) {
            return 6;
        }
        return 7;
    }
}
