package com.lairen.torneo.service.tabla;

import com.lairen.torneo.service.tabla.ArmadoTabla.LoQueCuenta;
import com.lairen.torneo.service.tabla.Desempate.Candidato;
import com.lairen.torneo.service.tabla.FilaTabla.EventoDeJugador;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Calcula la tabla de una tienda a partir de sus eventos terminados.
 * Es lógica pura (sin base de datos): la tabla no se guarda, se recalcula en cada consulta.
 *
 * El total es la suma de todos los eventos, igual para todas las tiendas: sin descartes ni puntos extra.
 * Participa todo jugador que jugó al menos un evento de la tienda. En los eventos que faltó
 * cuenta como ausencia (0 puntos). Los eventos no se agrupan por semana.
 */
public final class CalculadoraTablaTienda {

    private CalculadoraTablaTienda() {
    }

    /**
     * @param eventos   eventos terminados de la tienda, en orden cronológico
     * @param partidos partidos de esos eventos (para el cara a cara)
     * @param nombres  nombre de cada jugador, por id
     */
    public static List<FilaTabla> calcular(List<EventoParaTabla> eventos, List<PartidoParaTabla> partidos,
                                           Map<Long, String> nombres) {
        Map<Long, Map<Long, ResultadoEnEvento>> standings = ArmadoTabla.standings(eventos);
        List<Candidato> candidatos = new ArrayList<>();
        Map<Long, List<EventoDeJugador>> detalles = new HashMap<>();

        for (long jugadorId : ArmadoTabla.jugadores(eventos)) {
            LoQueCuenta cuenta = new LoQueCuenta();
            List<EventoDeJugador> detalle = new ArrayList<>();
            for (EventoParaTabla evento : eventos) {
                ResultadoEnEvento r = standings.get(evento.eventoId()).get(jugadorId);
                detalle.add(ArmadoTabla.eventoDeJugador(evento.eventoId(), r, false));
                cuenta.sumar(r);
            }
            candidatos.add(cuenta.candidato(jugadorId, nombres));
            detalles.put(jugadorId, detalle);
        }

        return ArmadoTabla.ordenar(candidatos, partidos, (posicion, c) -> {
            List<EventoDeJugador> detalle = detalles.get(c.jugadorId());
            return new FilaTabla(posicion, c.jugadorId(), c.nombre(), ArmadoTabla.jugadas(detalle), c.total(),
                    c.promedioOponente(), detalle);
        });
    }
}
