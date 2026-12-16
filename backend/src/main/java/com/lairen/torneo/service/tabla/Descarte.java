package com.lairen.torneo.service.tabla;

import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * Elige qué eventos se descartan de una lista de puntajes. Lo usa la tabla general (descarte semanal).
 *
 * Criterio, en orden:
 * 1. se descartan los puntajes más bajos;
 * 2. a igual puntaje, una ausencia sale antes que un evento jugado;
 * 3. a igual puntaje, sale el evento más antigua (así lo tachado no "salta" al sumar eventos).
 */
public final class Descarte {

    private Descarte() {
    }

    /**
     * Cuántas eventos se descartan de verdad: nunca todas, siempre cuenta al menos una.
     * Por ejemplo, una semana con una sola evento no descarta nada.
     */
    public static int cantidadEfectiva(int eventosADescartar, int cantidadDeEventos) {
        return Math.max(0, Math.min(eventosADescartar, cantidadDeEventos - 1));
    }

    /**
     * @param valores   puntaje que cuenta de cada evento, en orden cronológico
     * @param ausencias true en las posiciones donde el jugador no jugó (su valor es 0)
     * @param cantidad  cuántas eventos descartar
     * @return índices (en la lista original) de los eventos descartados
     */
    public static Set<Integer> elegir(List<Integer> valores, List<Boolean> ausencias, int cantidad) {
        return IntStream.range(0, valores.size())
                .boxed()
                .sorted(Comparator
                        .comparing((Integer i) -> valores.get(i))
                        .thenComparing(i -> ausencias.get(i) ? 0 : 1)
                        .thenComparing(i -> i))
                .limit(cantidad)
                .collect(Collectors.toUnmodifiableSet());
    }
}
