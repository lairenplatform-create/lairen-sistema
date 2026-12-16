package com.lairen.torneo.service.tabla;

import com.lairen.torneo.service.tabla.Desempate.Candidato;
import com.lairen.torneo.service.tabla.Desempate.Posicionado;
import com.lairen.torneo.service.tabla.FilaTabla.EventoDeJugador;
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

    /** El resultado de cada jugador en cada evento: eventoId → (jugadorId → resultado). */
    static Map<Long, Map<Long, ResultadoEnEvento>> standings(List<EventoParaTabla> eventos) {
        Map<Long, Map<Long, ResultadoEnEvento>> standings = new HashMap<>();
        for (EventoParaTabla evento : eventos) {
            Map<Long, ResultadoEnEvento> standing = new HashMap<>();
            evento.resultados().forEach(r -> standing.put(r.jugadorId(), r));
            standings.put(evento.eventoId(), standing);
        }
        return standings;
    }

    /** Todos los que jugaron al menos una de los eventos, en el orden en que aparecen. */
    static Set<Long> jugadores(List<EventoParaTabla> eventos) {
        Set<Long> jugadores = new LinkedHashSet<>();
        eventos.forEach(f -> f.resultados().forEach(r -> jugadores.add(r.jugadorId())));
        return jugadores;
    }

    /** El detalle de un evento para el jugador; r es null si faltó. */
    static EventoDeJugador eventoDeJugador(long eventoId, ResultadoEnEvento r, boolean descartada) {
        return r == null
                ? new EventoDeJugador(eventoId, null, null, 0, descartada)
                : new EventoDeJugador(eventoId, r.puntos(), r.posicion(), r.puntos(), descartada);
    }

    /** Eventos en las que el jugador aparece en el standing. */
    static int jugadas(List<EventoDeJugador> eventos) {
        return (int) eventos.stream().filter(f -> !f.ausente()).count();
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

    /** Lo que suma un jugador en los eventos que cuentan: total, puestos y datos de oponente. */
    static final class LoQueCuenta {

        private int total;
        private final List<Integer> posiciones = new ArrayList<>();
        private final List<BigDecimal> datosOponente = new ArrayList<>();

        /** Suma un evento que cuenta; r es null si faltó (vale 0). */
        void sumar(ResultadoEnEvento r) {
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
