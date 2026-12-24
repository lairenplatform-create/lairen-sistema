package com.lairen.torneo.service;

import com.lairen.torneo.entity.Emparejamiento;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Inscripcion;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.TipoEvento;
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
 * Todo lo que hace falta saber de un evento en curso para decidir qué sigue (armar ronda, borrador,
 * esperar resultados, terminar): presentes, partidos por ronda, borrador y standing del suizo. Recibe
 * los datos ya cargados (ver RondaService.situacion).
 */
final class SituacionEvento {
    final Evento evento;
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

    SituacionEvento(Evento evento, List<Inscripcion> inscripciones, List<Partido> partidos, List<Emparejamiento> borrador) {
        this.evento = evento;
        this.inscriptos = inscripciones.stream().filter(Inscripcion::isPresente).toList();
        this.partidos = partidos;
        this.porRonda = partidos.stream()
                .collect(Collectors.groupingBy(Partido::getRonda, LinkedHashMap::new, Collectors.toList()));
        this.borrador = borrador;
        int suizas = evento.getRondasSuizas() == null ? 0 : evento.getRondasSuizas();
        this.swissJugadas = (int) porRonda.keySet().stream().filter(r -> r <= suizas).count();
        this.rondasPublicadas = porRonda.size();
        this.standing = Standing.calcular(inscriptos.stream().map(i -> i.getJugador().getId()).toList(),
                cerradas(partidos).stream().filter(p -> p.getRonda() <= suizas).map(SituacionEvento::suizo).toList());
        decidir();
    }

    /** Los partidos de las rondas con todos los resultados: el standing no cambia a mitad de una ronda. */
    static List<Partido> cerradas(List<Partido> partidos) {
        Set<Integer> abiertas = partidos.stream().filter(Partido::isEnJuego).map(Partido::getRonda).collect(Collectors.toSet());
        return partidos.stream().filter(p -> !abiertas.contains(p.getRonda())).toList();
    }

    boolean activo(long jugadorId) {
        return inscriptos.stream().anyMatch(i -> i.getJugador().getId() == jugadorId && i.getDropEnRonda() == null);
    }

    private long activos() {
        return inscriptos.stream().filter(i -> i.getDropEnRonda() == null).count();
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
        int suizas = evento.getRondasSuizas() == null ? 0 : evento.getRondasSuizas();
        return porRonda.entrySet().stream().filter(e -> e.getKey() > suizas).map(Map.Entry::getValue).toList();
    }

    String ultimaEtiqueta() {
        return porRonda.isEmpty() ? "" : porRonda.values().stream().reduce((a, b) -> b).orElseThrow().getFirst().getEtiquetaRonda();
    }

    private void decidir() {
        if (evento.getEstado() == EstadoEvento.TERMINADA) {
            siguiente = TERMINADA;
        } else if (!borrador.isEmpty()) {
            siguiente = BORRADOR;
        } else if (faltanResultados()) {
            siguiente = ESPERANDO;
        } else if (swissJugadas < evento.getRondasSuizas() && activos() < 2) {
            siguiente = TERMINAR;
            aviso = "Quedaron menos de 2 jugadores: el evento termina con lo jugado.";
        } else if (swissJugadas < evento.getRondasSuizas()) {
            generar("Ronda " + (swissJugadas + 1));
        } else if (evento.getCorte() == null) {
            decidirCorte();
        } else if (rondasTop().size() < Corte.rondas(evento.getCorte())) {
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
        boolean esTop = ultima.getFirst().getRonda() > evento.getRondasSuizas();
        if (esTop && ultima.stream().anyMatch(p -> !p.esBye() && p.getGanador() == null)) {
            aviso = "En el top cut no puede haber empates: corregí el resultado de la ronda "
                    + ultima.getFirst().getEtiquetaRonda() + ".";
            return true;
        }
        return false;
    }

    /** Terminó el suizo y el top todavía no se armó: se arma con los que siguen, o se termina. */
    private void decidirCorte() {
        long activos = activos();
        boolean repechaje = evento.getTipo() == TipoEvento.REPECHAJE; // B20: entran todos, con byes
        corteDisponible = Corte.tamano(repechaje ? Integer.valueOf((int) activos) : evento.getTopCut(), (int) activos);
        if (corteDisponible == null) {
            siguiente = TERMINAR;
            if (evento.getTopCut() != null) {
                aviso = "Quedaron muy pocos jugadores para el top cut: el evento termina con el suizo.";
            }
            return;
        }
        generar(Corte.etiqueta(Corte.llave(corteDisponible)));
        if (!repechaje && !corteDisponible.equals(evento.getTopCut())) {
            aviso = "Quedaron " + activos + " jugadores, así que se juega un top " + corteDisponible + ".";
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
        if (evento.getCorte() == null || top.isEmpty()) {
            return standing;
        }
        Map<Long, Integer> llego = new HashMap<>();
        for (int i = 0; i < top.size(); i++) {
            for (Partido p : top.get(i)) {
                llego.put(p.getJugadorA().getId(), i + 1);
                if (p.getJugadorB() != null) {
                    llego.put(p.getJugadorB().getId(), i + 1);
                }
            }
        }
        cerradas(top.getLast()).stream().filter(p -> p.getGanador() != null) // cerró la ronda: los que ganaron, arriba
                .forEach(p -> llego.put(p.getGanador().getId(), top.size() + 1));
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
