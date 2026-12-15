package com.lairen.torneo.service.tabla;

import com.lairen.torneo.service.tabla.Desempate.Candidato;
import com.lairen.torneo.service.tabla.Desempate.Posicionado;
import com.lairen.torneo.service.tabla.FilaTabla.FechaDeJugador;
import com.lairen.torneo.service.tabla.FilaTablaGeneral.SemanaDeJugador;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Calcula la tabla general: suma de todas las semanas con el descarte semanal.
 * Es lógica pura (sin base de datos): la tabla no se guarda, se recalcula en cada consulta.
 *
 * - Semana abierta: se suman sus fechas sin descarte (es provisorio).
 * - Semana cerrada: a cada jugador se le descarta su fecha con menos puntos; si faltó a alguna,
 *   se descarta la ausencia. A igual puntaje se descarta la más antigua.
 * - El total es la suma de todas las semanas.
 * - Desempates: los mismos que las tablas por tienda (ver {@link Desempate}), con todos los partidos.
 */
public final class CalculadoraTablaGeneral {

    /** Cada semana cerrada descarta una fecha por jugador. */
    static final int DESCARTES_POR_SEMANA = 1;

    private CalculadoraTablaGeneral() {
    }

    /**
     * @param semanas  semanas en orden, con sus fechas
     * @param partidos partidos de esas fechas (para el cara a cara)
     * @param nombres  nombre de cada jugador, por id
     */
    public static List<FilaTablaGeneral> calcular(List<SemanaParaTabla> semanas, List<PartidoParaTabla> partidos,
                                                  Map<Long, String> nombres) {
        // standing de cada fecha, por jugador
        Map<Long, Map<Long, ResultadoEnFecha>> standings = new HashMap<>();
        Set<Long> jugadores = new LinkedHashSet<>();
        for (SemanaParaTabla semana : semanas) {
            for (FechaParaTabla fecha : semana.fechas()) {
                Map<Long, ResultadoEnFecha> standing = new HashMap<>();
                for (ResultadoEnFecha r : fecha.resultados()) {
                    standing.put(r.jugadorId(), r);
                    jugadores.add(r.jugadorId());
                }
                standings.put(fecha.fechaId(), standing);
            }
        }

        List<Candidato> candidatos = new ArrayList<>();
        Map<Long, List<SemanaDeJugador>> detalles = new HashMap<>();
        Map<Long, Integer> jugadas = new HashMap<>();

        for (long jugadorId : jugadores) {
            int total = 0;
            int fechasJugadas = 0;
            List<Integer> posicionesQueCuentan = new ArrayList<>();
            List<BigDecimal> datosQueCuentan = new ArrayList<>();
            List<SemanaDeJugador> detalle = new ArrayList<>();

            for (SemanaParaTabla semana : semanas) {
                List<ResultadoEnFecha> suyos = semana.fechas().stream()
                        .map(f -> standings.get(f.fechaId()).get(jugadorId))
                        .toList();
                List<Integer> valores = suyos.stream().map(r -> r == null ? 0 : r.puntos()).toList();
                List<Boolean> ausencias = suyos.stream().map(r -> r == null).toList();

                Set<Integer> descartadas = semana.cerrada()
                        ? Descarte.elegir(valores, ausencias,
                                Descarte.cantidadEfectiva(DESCARTES_POR_SEMANA, valores.size()))
                        : Set.of();

                int totalSemana = 0;
                List<FechaDeJugador> fechasDeLaSemana = new ArrayList<>();
                for (int i = 0; i < suyos.size(); i++) {
                    ResultadoEnFecha r = suyos.get(i);
                    boolean descartada = descartadas.contains(i);
                    fechasDeLaSemana.add(new FechaDeJugador(semana.fechas().get(i).fechaId(),
                            r == null ? null : r.puntos(),
                            r == null ? null : r.posicion(),
                            valores.get(i),
                            descartada));
                    if (r != null) {
                        fechasJugadas++;
                    }
                    if (!descartada) {
                        totalSemana += valores.get(i);
                        if (r != null) {
                            posicionesQueCuentan.add(r.posicion());
                            if (r.datoOponente() != null) {
                                datosQueCuentan.add(r.datoOponente());
                            }
                        }
                    }
                }
                total += totalSemana;
                detalle.add(new SemanaDeJugador(semana.numero(), semana.cerrada(), totalSemana, fechasDeLaSemana));
            }

            candidatos.add(new Candidato(jugadorId, nombres.getOrDefault(jugadorId, "#" + jugadorId), total,
                    CalculadoraTablaTienda.promedio(datosQueCuentan), posicionesQueCuentan));
            detalles.put(jugadorId, detalle);
            jugadas.put(jugadorId, fechasJugadas);
        }

        List<FilaTablaGeneral> tabla = new ArrayList<>();
        for (Posicionado p : Desempate.ordenar(candidatos, partidos)) {
            Candidato c = p.candidato();
            tabla.add(new FilaTablaGeneral(p.posicion(), c.jugadorId(), c.nombre(), jugadas.get(c.jugadorId()),
                    c.total(), c.promedioOponente(), detalles.get(c.jugadorId())));
        }
        return tabla;
    }
}
