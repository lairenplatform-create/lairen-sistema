package com.lairen.torneo.service.tabla;

import com.lairen.torneo.service.tabla.ArmadoTabla.LoQueCuenta;
import com.lairen.torneo.service.tabla.Desempate.Candidato;
import com.lairen.torneo.service.tabla.FilaTabla.FechaDeJugador;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Calcula la tabla de una tienda a partir de sus fechas terminadas.
 * Es lógica pura (sin base de datos): la tabla no se guarda, se recalcula en cada consulta.
 *
 * El total es la suma de todas las fechas, igual para todas las tiendas: sin descartes ni puntos extra.
 * Participa todo jugador que jugó al menos una fecha de la tienda. En las fechas que faltó
 * cuenta como ausencia (0 puntos). Las fechas no se agrupan por semana.
 */
public final class CalculadoraTablaTienda {

    private CalculadoraTablaTienda() {
    }

    /**
     * @param fechas   fechas terminadas de la tienda, en orden cronológico
     * @param partidos partidos de esas fechas (para el cara a cara)
     * @param nombres  nombre de cada jugador, por id
     */
    public static List<FilaTabla> calcular(List<FechaParaTabla> fechas, List<PartidoParaTabla> partidos,
                                           Map<Long, String> nombres) {
        Map<Long, Map<Long, ResultadoEnFecha>> standings = ArmadoTabla.standings(fechas);
        List<Candidato> candidatos = new ArrayList<>();
        Map<Long, List<FechaDeJugador>> detalles = new HashMap<>();

        for (long jugadorId : ArmadoTabla.jugadores(fechas)) {
            LoQueCuenta cuenta = new LoQueCuenta();
            List<FechaDeJugador> detalle = new ArrayList<>();
            for (FechaParaTabla fecha : fechas) {
                ResultadoEnFecha r = standings.get(fecha.fechaId()).get(jugadorId);
                detalle.add(ArmadoTabla.fechaDeJugador(fecha.fechaId(), r, false));
                cuenta.sumar(r);
            }
            candidatos.add(cuenta.candidato(jugadorId, nombres));
            detalles.put(jugadorId, detalle);
        }

        return ArmadoTabla.ordenar(candidatos, partidos, (posicion, c) -> {
            List<FechaDeJugador> detalle = detalles.get(c.jugadorId());
            return new FilaTabla(posicion, c.jugadorId(), c.nombre(), ArmadoTabla.jugadas(detalle), c.total(),
                    c.promedioOponente(), detalle);
        });
    }
}
