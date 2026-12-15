package com.lairen.torneo.service.tabla;

import com.lairen.torneo.service.tabla.Desempate.Candidato;
import com.lairen.torneo.service.tabla.Desempate.Posicionado;
import com.lairen.torneo.service.tabla.FilaTabla.FechaDeJugador;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.BiFunction;

/**
 * Piezas comunes de las tablas (la de cada tienda y la general): leer los standings, juntar lo que
 * cuenta de cada jugador y ordenar con los desempates. Lógica pura, sin base de datos.
 */
final class ArmadoTabla {

    /** Escala del promedio de oponente (igual que la columna dato_oponente). */
    static final int ESCALA_PROMEDIO = 10;

    private ArmadoTabla() {
    }

    /** El resultado de cada jugador en cada fecha: fechaId → (jugadorId → resultado). */
    static Map<Long, Map<Long, ResultadoEnFecha>> standings(List<FechaParaTabla> fechas) {
        Map<Long, Map<Long, ResultadoEnFecha>> standings = new HashMap<>();
        for (FechaParaTabla fecha : fechas) {
            Map<Long, ResultadoEnFecha> standing = new HashMap<>();
            fecha.resultados().forEach(r -> standing.put(r.jugadorId(), r));
            standings.put(fecha.fechaId(), standing);
        }
        return standings;
    }

    /** Todos los que jugaron al menos una de las fechas, en el orden en que aparecen. */
    static Set<Long> jugadores(List<FechaParaTabla> fechas) {
        Set<Long> jugadores = new LinkedHashSet<>();
        fechas.forEach(f -> f.resultados().forEach(r -> jugadores.add(r.jugadorId())));
        return jugadores;
    }

    /** El detalle de una fecha para el jugador; r es null si faltó. */
    static FechaDeJugador fechaDeJugador(long fechaId, ResultadoEnFecha r, boolean descartada) {
        return r == null
                ? new FechaDeJugador(fechaId, null, null, 0, descartada)
                : new FechaDeJugador(fechaId, r.puntos(), r.posicion(), r.puntos(), descartada);
    }

    /** Fechas en las que el jugador aparece en el standing. */
    static int jugadas(List<FechaDeJugador> fechas) {
        return (int) fechas.stream().filter(f -> !f.ausente()).count();
    }

    /** Ordena con los desempates y arma cada fila con su posición. */
    static <F> List<F> ordenar(List<Candidato> candidatos, List<PartidoParaTabla> partidos,
                               BiFunction<Integer, Candidato, F> fila) {
        List<F> tabla = new ArrayList<>();
        for (Posicionado p : Desempate.ordenar(candidatos, partidos)) {
            tabla.add(fila.apply(p.posicion(), p.candidato()));
        }
        return tabla;
    }

    /** Lo que suma un jugador en las fechas que cuentan: total, puestos y datos de oponente. */
    static final class LoQueCuenta {

        private int total;
        private final List<Integer> posiciones = new ArrayList<>();
        private final List<BigDecimal> datosOponente = new ArrayList<>();

        /** Suma una fecha que cuenta; r es null si faltó (vale 0). */
        void sumar(ResultadoEnFecha r) {
            if (r == null) {
                return;
            }
            total += r.puntos();
            posiciones.add(r.posicion());
            if (r.datoOponente() != null) {
                datosOponente.add(r.datoOponente());
            }
        }

        Candidato candidato(long jugadorId, Map<Long, String> nombres) {
            return new Candidato(jugadorId, nombres.getOrDefault(jugadorId, "#" + jugadorId), total,
                    promedio(datosOponente), posiciones);
        }

        private static BigDecimal promedio(List<BigDecimal> valores) {
            if (valores.isEmpty()) {
                return null;
            }
            BigDecimal suma = valores.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
            return suma.divide(BigDecimal.valueOf(valores.size()), ESCALA_PROMEDIO, RoundingMode.HALF_EVEN);
        }
    }
}
