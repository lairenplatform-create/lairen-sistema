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

/**
 * Calcula la tabla de una tienda a partir de sus fechas terminadas.
 * Es lógica pura (sin base de datos): la tabla no se guarda, se recalcula en cada consulta.
 *
 * El total es la suma de todas las fechas, igual para todas las tiendas: sin descartes ni puntos extra.
 * Participa todo jugador que jugó al menos una fecha de la tienda. En las fechas que faltó
 * cuenta como ausencia (0 puntos). Las fechas no se agrupan por semana.
 */
public final class CalculadoraTablaTienda {

    /** Escala del promedio de oponente (igual que la columna dato_oponente). */
    static final int ESCALA_PROMEDIO = 10;

    private CalculadoraTablaTienda() {
    }

    /**
     * @param fechas   fechas terminadas de la tienda, en orden cronológico
     * @param partidos partidos de esas fechas (para el cara a cara)
     * @param nombres  nombre de cada jugador, por id
     */
    public static List<FilaTabla> calcular(List<FechaParaTabla> fechas, List<PartidoParaTabla> partidos,
                                           Map<Long, String> nombres) {
        // resultados por jugador y por fecha
        Set<Long> jugadores = new LinkedHashSet<>();
        List<Map<Long, ResultadoEnFecha>> porFecha = new ArrayList<>();
        for (FechaParaTabla fecha : fechas) {
            Map<Long, ResultadoEnFecha> standing = new HashMap<>();
            for (ResultadoEnFecha r : fecha.resultados()) {
                standing.put(r.jugadorId(), r);
                jugadores.add(r.jugadorId());
            }
            porFecha.add(standing);
        }

        List<Candidato> candidatos = new ArrayList<>();
        Map<Long, List<FechaDeJugador>> detalles = new HashMap<>();
        Map<Long, Integer> jugadas = new HashMap<>();

        for (long jugadorId : jugadores) {
            List<ResultadoEnFecha> suyos = porFecha.stream().map(m -> m.get(jugadorId)).toList();

            int total = 0;
            List<FechaDeJugador> detalle = new ArrayList<>();
            List<Integer> posicionesQueCuentan = new ArrayList<>();
            List<BigDecimal> datosQueCuentan = new ArrayList<>();
            for (int i = 0; i < fechas.size(); i++) {
                ResultadoEnFecha r = suyos.get(i);
                detalle.add(new FechaDeJugador(fechas.get(i).fechaId(),
                        r == null ? null : r.puntos(),
                        r == null ? null : r.posicion(),
                        r == null ? 0 : r.puntos(),
                        false));
                if (r != null) {
                    total += r.puntos();
                    posicionesQueCuentan.add(r.posicion());
                    if (r.datoOponente() != null) {
                        datosQueCuentan.add(r.datoOponente());
                    }
                }
            }

            candidatos.add(new Candidato(jugadorId, nombres.getOrDefault(jugadorId, "#" + jugadorId),
                    total, promedio(datosQueCuentan), posicionesQueCuentan));
            detalles.put(jugadorId, detalle);
            jugadas.put(jugadorId, (int) suyos.stream().filter(r -> r != null).count());
        }

        List<FilaTabla> tabla = new ArrayList<>();
        for (Posicionado p : Desempate.ordenar(candidatos, partidos)) {
            Candidato c = p.candidato();
            tabla.add(new FilaTabla(p.posicion(), c.jugadorId(), c.nombre(), jugadas.get(c.jugadorId()),
                    c.total(), c.promedioOponente(), detalles.get(c.jugadorId())));
        }
        return tabla;
    }

    static BigDecimal promedio(List<BigDecimal> valores) {
        if (valores.isEmpty()) {
            return null;
        }
        BigDecimal suma = valores.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return suma.divide(BigDecimal.valueOf(valores.size()), ESCALA_PROMEDIO, RoundingMode.HALF_EVEN);
    }
}
