package com.lairen.torneo.service.regla;

import com.lairen.torneo.entity.ReglaEnum;
import java.util.List;
import java.util.Set;
import java.util.stream.IntStream;

/**
 * Regla de puntuación de una tienda (patrón Strategy). Hay una implementación por tienda;
 * agregar una tienda nueva es agregar una clase, sin tocar el resto.
 *
 * Algoritmo, igual para todas:
 * 1. una posición por cada fecha terminada de la tienda, en orden; ausencia = 0;
 * 2. si la tienda da punto por asistencia, +1 a cada fecha jugada (las ausencias quedan en 0);
 * 3. se descartan las N peores, pero siempre cuenta al menos una fecha;
 * 4. el total es la suma de lo que queda.
 */
public interface ReglaTienda {

    ReglaEnum tipo();

    /** Dealers: 1, el resto: 0. */
    int puntosPorAsistencia();

    /** Dealers: 1, Antigua: 2, Citadel: 0. */
    int fechasADescartar();

    /**
     * @param puntos puntos en cada fecha terminada de la tienda, en orden;
     *               null = ausencia
     */
    default ResultadoRegla aplicar(List<Integer> puntos) {
        List<Boolean> ausencias = puntos.stream().map(p -> p == null).toList();
        List<Integer> valores = puntos.stream()
                .map(p -> p == null ? 0 : p + puntosPorAsistencia())
                .toList();

        int cantidad = Descarte.cantidadEfectiva(fechasADescartar(), valores.size());
        Set<Integer> descartadas = Descarte.elegir(valores, ausencias, cantidad);

        int total = IntStream.range(0, valores.size())
                .filter(i -> !descartadas.contains(i))
                .map(valores::get)
                .sum();
        return new ResultadoRegla(valores, descartadas, total);
    }

    default int calcularTotal(List<Integer> puntos) {
        return aplicar(puntos).total();
    }
}
