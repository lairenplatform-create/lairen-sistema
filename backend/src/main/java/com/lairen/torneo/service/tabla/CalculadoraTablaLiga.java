package com.lairen.torneo.service.tabla;

import com.lairen.torneo.service.tabla.ArmadoTabla.LoQueCuenta;
import com.lairen.torneo.service.tabla.Desempate.Candidato;
import com.lairen.torneo.service.tabla.FilaTabla.EventoDeJugador;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * B16: la tabla de una liga. Cada fecha ya viene con los puntos de las reglas de la liga. A cada jugador se le
 * descartan sus peores fechas (faltar vale 0 y sale primero) y se le suman sus ajustes. Desempata como las
 * otras tablas. Lógica pura, sin base de datos.
 */
public final class CalculadoraTablaLiga {

    private CalculadoraTablaLiga() {
    }

    /**
     * @param fechas    fechas terminadas, en orden cronológico, con los puntos de la liga
     * @param partidos  partidos de esas fechas (para el cara a cara)
     * @param descartes cuántas peores fechas no cuentan
     * @param ajustes   suma de los ajustes de cada jugador
     */
    public static List<FilaTabla> calcular(List<EventoParaTabla> fechas, List<PartidoParaTabla> partidos,
                                           Map<Long, String> nombres, int descartes, Map<Long, Integer> ajustes) {
        Map<Long, Map<Long, ResultadoEnEvento>> standings = ArmadoTabla.standings(fechas);
        Set<Long> jugadores = new LinkedHashSet<>(ArmadoTabla.jugadores(fechas));
        jugadores.addAll(ajustes.keySet());
        List<Candidato> candidatos = new ArrayList<>();
        Map<Long, List<EventoDeJugador>> detalles = new HashMap<>();

        for (long jugadorId : jugadores) {
            List<ResultadoEnEvento> suyos = fechas.stream().map(f -> standings.get(f.eventoId()).get(jugadorId)).toList();
            Set<Integer> descartadas = Descarte.elegir(suyos.stream().map(r -> r == null ? 0 : r.puntos()).toList(),
                    suyos.stream().map(r -> r == null).toList(), Descarte.cantidadEfectiva(descartes, suyos.size()));
            LoQueCuenta cuenta = new LoQueCuenta();
            List<EventoDeJugador> detalle = new ArrayList<>();
            for (int i = 0; i < suyos.size(); i++) {
                detalle.add(ArmadoTabla.eventoDeJugador(fechas.get(i).eventoId(), suyos.get(i), descartadas.contains(i)));
                if (!descartadas.contains(i)) {
                    cuenta.sumar(suyos.get(i));
                }
            }
            Candidato c = cuenta.candidato(jugadorId, nombres);
            candidatos.add(new Candidato(jugadorId, c.nombre(), c.total() + ajustes.getOrDefault(jugadorId, 0),
                    c.promedioOponente(), c.posicionesQueCuentan()));
            detalles.put(jugadorId, detalle);
        }

        return ArmadoTabla.ordenar(candidatos, partidos, (posicion, c) -> {
            List<EventoDeJugador> detalle = detalles.get(c.jugadorId());
            return new FilaTabla(posicion, c.jugadorId(), c.nombre(), ArmadoTabla.jugadas(detalle), c.total(),
                    c.promedioOponente(), detalle);
        });
    }
}
