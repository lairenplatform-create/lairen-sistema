package com.lairen.torneo.service.tabla;

import com.lairen.torneo.service.tabla.ArmadoTabla.LoQueCuenta;
import com.lairen.torneo.service.tabla.Desempate.Candidato;
import com.lairen.torneo.service.tabla.FilaTabla.FechaDeJugador;
import com.lairen.torneo.service.tabla.FilaTablaGeneral.SemanaDeJugador;
import java.util.ArrayList;
import java.util.HashMap;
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
        List<FechaParaTabla> fechas = semanas.stream().flatMap(s -> s.fechas().stream()).toList();
        Map<Long, Map<Long, ResultadoEnFecha>> standings = ArmadoTabla.standings(fechas);
        List<Candidato> candidatos = new ArrayList<>();
        Map<Long, List<SemanaDeJugador>> detalles = new HashMap<>();

        for (long jugadorId : ArmadoTabla.jugadores(fechas)) {
            LoQueCuenta cuenta = new LoQueCuenta();
            List<SemanaDeJugador> detalle = semanas.stream()
                    .map(semana -> semanaDe(semana, jugadorId, standings, cuenta))
                    .toList();
            candidatos.add(cuenta.candidato(jugadorId, nombres));
            detalles.put(jugadorId, detalle);
        }

        return ArmadoTabla.ordenar(candidatos, partidos, (posicion, c) -> {
            List<SemanaDeJugador> detalle = detalles.get(c.jugadorId());
            int jugadas = detalle.stream().mapToInt(s -> ArmadoTabla.jugadas(s.fechas())).sum();
            return new FilaTablaGeneral(posicion, c.jugadorId(), c.nombre(), jugadas, c.total(),
                    c.promedioOponente(), detalle);
        });
    }

    /** La semana del jugador: con la semana cerrada, descarta su peor fecha; suma a "cuenta" lo que vale. */
    private static SemanaDeJugador semanaDe(SemanaParaTabla semana, long jugadorId,
                                            Map<Long, Map<Long, ResultadoEnFecha>> standings, LoQueCuenta cuenta) {
        List<ResultadoEnFecha> suyos = semana.fechas().stream()
                .map(f -> standings.get(f.fechaId()).get(jugadorId))
                .toList();
        Set<Integer> descartadas = descartadas(semana, suyos);

        int total = 0;
        List<FechaDeJugador> fechas = new ArrayList<>();
        for (int i = 0; i < suyos.size(); i++) {
            FechaDeJugador fecha = ArmadoTabla.fechaDeJugador(semana.fechas().get(i).fechaId(), suyos.get(i),
                    descartadas.contains(i));
            fechas.add(fecha);
            if (!fecha.descartada()) {
                total += fecha.valor();
                cuenta.sumar(suyos.get(i));
            }
        }
        return new SemanaDeJugador(semana.numero(), semana.cerrada(), total, fechas);
    }

    /** Las fechas que se descartan (por índice): ninguna si la semana sigue abierta. */
    private static Set<Integer> descartadas(SemanaParaTabla semana, List<ResultadoEnFecha> suyos) {
        if (!semana.cerrada()) {
            return Set.of();
        }
        List<Integer> valores = suyos.stream().map(r -> r == null ? 0 : r.puntos()).toList();
        List<Boolean> ausencias = suyos.stream().map(r -> r == null).toList();
        return Descarte.elegir(valores, ausencias, Descarte.cantidadEfectiva(DESCARTES_POR_SEMANA, valores.size()));
    }
}
