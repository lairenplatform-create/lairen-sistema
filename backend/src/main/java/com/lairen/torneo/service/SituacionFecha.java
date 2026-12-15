package com.lairen.torneo.service;

import com.lairen.torneo.entity.Emparejamiento;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.suizo.Corte;
import com.lairen.torneo.suizo.FilaSuizo;
import com.lairen.torneo.suizo.PartidoSuizo;
import com.lairen.torneo.suizo.Standing;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import static com.lairen.torneo.service.RondaService.BORRADOR;
import static com.lairen.torneo.service.RondaService.ESPERANDO;
import static com.lairen.torneo.service.RondaService.GENERAR;
import static com.lairen.torneo.service.RondaService.TERMINADA;
import static com.lairen.torneo.service.RondaService.TERMINAR;

/**
 * Todo lo que hace falta saber de una fecha en curso para decidir qué sigue (armar ronda, borrador,
 * esperar resultados, terminar): presentes, partidos por ronda, borrador y standing del suizo. Recibe
 * los datos ya cargados (ver RondaService.situacion).
 */
final class SituacionFecha {
    final Fecha fecha;
    final List<Inscripcion> inscriptos;
    final List<Partido> partidos;
    final Map<Integer, List<Partido>> porRonda;
    final List<Emparejamiento> borrador;
    final List<FilaSuizo> standing;
    final int swissJugadas;
    final int rondasPublicadas;
    Integer corteDisponible;
    String siguiente;
    String etiquetaSiguiente;
    String aviso;

    SituacionFecha(Fecha fecha, List<Inscripcion> inscripciones, List<Partido> partidos, List<Emparejamiento> borrador) {
        this.fecha = fecha;
        this.inscriptos = inscripciones.stream().filter(Inscripcion::isPresente).toList();
        this.partidos = partidos;
        this.porRonda = partidos.stream()
                .collect(Collectors.groupingBy(Partido::getRonda, LinkedHashMap::new, Collectors.toList()));
        this.borrador = borrador;
        int suizas = fecha.getRondasSuizas() == null ? 0 : fecha.getRondasSuizas();
        this.swissJugadas = (int) porRonda.keySet().stream().filter(r -> r <= suizas).count();
        this.rondasPublicadas = porRonda.size();
        this.standing = Standing.calcular(inscriptos.stream().map(i -> i.getJugador().getId()).toList(),
                partidos.stream().filter(p -> p.getRonda() <= suizas).map(SituacionFecha::suizo).toList());
        decidir();
    }

    boolean activo(long jugadorId) {
        return inscriptos.stream().anyMatch(i -> i.getJugador().getId() == jugadorId && i.getDropEnRonda() == null);
    }

    Map<Long, Jugador> jugadoresPorId() {
        Map<Long, Jugador> m = new HashMap<>();
        inscriptos.forEach(i -> m.put(i.getJugador().getId(), i.getJugador()));
        return m;
    }

    Map<Long, Set<Long>> rivales() {
        Map<Long, Set<Long>> m = new HashMap<>();
        for (Partido p : partidos) {
            if (p.getJugadorB() != null) {
                m.computeIfAbsent(p.getJugadorA().getId(), k -> new HashSet<>()).add(p.getJugadorB().getId());
                m.computeIfAbsent(p.getJugadorB().getId(), k -> new HashSet<>()).add(p.getJugadorA().getId());
            }
        }
        return m;
    }

    Set<Long> conBye() {
        return partidos.stream().filter(Partido::esBye).map(p -> p.getJugadorA().getId()).collect(Collectors.toSet());
    }

    List<List<Partido>> rondasTop() {
        int suizas = fecha.getRondasSuizas() == null ? 0 : fecha.getRondasSuizas();
        return porRonda.entrySet().stream().filter(e -> e.getKey() > suizas).map(Map.Entry::getValue).toList();
    }

    String ultimaEtiqueta() {
        return porRonda.isEmpty() ? "" : porRonda.values().stream().reduce((a, b) -> b).orElseThrow().getFirst().getEtiquetaRonda();
    }

    private void decidir() {
        if (fecha.getEstado() == EstadoFecha.TERMINADA) {
            siguiente = TERMINADA;
        } else if (!borrador.isEmpty()) {
            siguiente = BORRADOR;
        } else if (faltanResultados()) {
            siguiente = ESPERANDO;
        } else if (swissJugadas < fecha.getRondasSuizas()) {
            generar("Ronda " + (swissJugadas + 1));
        } else if (fecha.getCorte() == null) {
            decidirCorte();
        } else if (rondasTop().size() < Corte.rondas(fecha.getCorte())) {
            generar(Corte.etiqueta(rondasTop().getLast().size()));
        } else {
            siguiente = TERMINAR;
        }
    }

    /** true si la última ronda tiene mesas en juego, o empates en el top cut (ahí no puede haber). */
    private boolean faltanResultados() {
        if (porRonda.isEmpty()) {
            return false;
        }
        List<Partido> ultima = porRonda.values().stream().reduce((a, b) -> b).orElseThrow();
        if (ultima.stream().anyMatch(Partido::isEnJuego)) {
            return true;
        }
        boolean esTop = ultima.getFirst().getRonda() > fecha.getRondasSuizas();
        if (esTop && ultima.stream().anyMatch(p -> !p.esBye() && p.getGanador() == null)) {
            aviso = "En el top cut no puede haber empates: corregí el resultado de la ronda "
                    + ultima.getFirst().getEtiquetaRonda() + ".";
            return true;
        }
        return false;
    }

    /** Terminó el suizo y el top todavía no se armó: se arma con los que siguen, o se termina. */
    private void decidirCorte() {
        long activos = inscriptos.stream().filter(i -> i.getDropEnRonda() == null).count();
        corteDisponible = Corte.tamano(fecha.getTopCut(), (int) activos);
        if (corteDisponible == null) {
            siguiente = TERMINAR;
            if (fecha.getTopCut() != null) {
                aviso = "Quedaron muy pocos jugadores para el top cut: la fecha termina con el suizo.";
            }
            return;
        }
        generar(Corte.etiqueta(corteDisponible));
        if (!corteDisponible.equals(fecha.getTopCut())) {
            aviso = "Quedaron " + activos + " jugadores: el top " + fecha.getTopCut() + " se juega como "
                    + Corte.etiqueta(corteDisponible).toLowerCase() + ".";
        }
    }

    private void generar(String etiqueta) {
        siguiente = GENERAR;
        etiquetaSiguiente = etiqueta;
    }

    /**
     * El puesto de cada uno: los del corte primero (el que llegó más lejos arriba; a igual ronda, el
     * mejor del suizo), después el resto en el orden del suizo.
     */
    List<FilaSuizo> posicionesFinales() {
        List<List<Partido>> top = rondasTop();
        if (fecha.getCorte() == null || top.isEmpty()) {
            return standing;
        }
        Map<Long, Integer> llego = new HashMap<>();
        for (List<Partido> ronda : top) {
            for (Partido p : ronda) {
                llego.merge(p.getJugadorA().getId(), 1, Integer::sum);
                if (p.getJugadorB() != null) {
                    llego.merge(p.getJugadorB().getId(), 1, Integer::sum);
                }
            }
        }
        Partido final_ = top.size() == Corte.rondas(fecha.getCorte()) ? top.getLast().getFirst() : null;
        if (final_ != null && final_.getGanador() != null) {
            llego.merge(final_.getGanador().getId(), 1, Integer::sum);
        }
        List<FilaSuizo> orden = new ArrayList<>(standing);
        Map<Long, Integer> suizo = new HashMap<>();
        for (int i = 0; i < standing.size(); i++) {
            suizo.put(standing.get(i).jugadorId(), i);
        }
        orden.sort(Comparator.<FilaSuizo>comparingInt(f -> -llego.getOrDefault(f.jugadorId(), 0))
                .thenComparingInt(f -> suizo.get(f.jugadorId())));
        return orden;
    }

    static PartidoSuizo suizo(Partido p) {
        return new PartidoSuizo(p.getRonda(), p.getJugadorA().getId(),
                p.getJugadorB() == null ? null : p.getJugadorB().getId(),
                p.getGanador() == null ? null : p.getGanador().getId(),
                p.getGamesGanador(), p.getGamesPerdedor(), p.isEnJuego());
    }
}
