package com.lairen.torneo.service;

import com.lairen.torneo.dto.EstadisticasTiendaResponse;
import com.lairen.torneo.dto.EstadisticasTiendaResponse.AsistenciaEvento;
import com.lairen.torneo.dto.EstadisticasTiendaResponse.Habitual;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import java.text.Collator;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Asistencia y jugadores de una tienda, para su panel. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EstadisticasTiendaService {

    static final int MAXIMO_HABITUALES = 10;

    private final EventoRepository eventos;
    private final ResultadoEventoRepository resultados;
    private final JugadorRepository jugadores;

    public EstadisticasTiendaResponse de(long tiendaId) {
        // de la más vieja a la más nueva, para saber quién vino por primera vez; solo las fechas de liga (B6)
        List<Evento> todas = eventos.listarDeTienda(tiendaId).reversed().stream().filter(f -> f.getSemana() != null).toList();
        List<Evento> jugadas = todas.stream()
                .filter(f -> f.getEstado() == EstadoEvento.TERMINADA || f.getEstado() == EstadoEvento.EN_CURSO)
                .toList();
        int noJugadas = (int) todas.stream().filter(f -> f.getEstado() == EstadoEvento.NO_JUGADA).count();

        Unidos unidos = Unidos.de(jugadores.listarTodos());
        Map<Long, Set<Long>> personasPorEvento = personasPorEvento(jugadas, unidos);

        Set<Long> yaVinieron = new LinkedHashSet<>();
        Map<Long, Integer> eventosPorPersona = new HashMap<>();
        List<AsistenciaEvento> asistencia = new ArrayList<>();
        for (Evento f : jugadas) {
            Set<Long> personas = personasPorEvento.getOrDefault(f.getId(), Set.of());
            int nuevos = 0;
            for (Long persona : personas) {
                if (yaVinieron.add(persona)) {
                    nuevos++;
                }
                eventosPorPersona.merge(persona, 1, Integer::sum);
            }
            asistencia.add(new AsistenciaEvento(f.getId(), f.numeroDeSemana(), f.getDia(), personas.size(), nuevos));
        }

        int maxima = asistencia.stream().mapToInt(AsistenciaEvento::jugadores).max().orElse(0);
        return new EstadisticasTiendaResponse(jugadas.size(), noJugadas, yaVinieron.size(), promedio(asistencia),
                maxima, asistencia, habituales(eventosPorPersona, unidos));
    }

    /** Las personas (ya resueltas a su principal) que jugó cada evento. */
    private Map<Long, Set<Long>> personasPorEvento(List<Evento> jugadas, Unidos unidos) {
        Map<Long, Set<Long>> personasPorEvento = new HashMap<>();
        for (ResultadoEvento r : resultados.listarPorEventos(jugadas.stream().map(Evento::getId).toList())) {
            personasPorEvento.computeIfAbsent(r.getEvento().getId(), id -> new HashSet<>())
                    .add(unidos.ref(r.getJugador()).id());
        }
        return personasPorEvento;
    }

    /** Jugadores por evento, con un decimal. */
    private static double promedio(List<AsistenciaEvento> asistencia) {
        double promedio = asistencia.stream().mapToInt(AsistenciaEvento::jugadores).average().orElse(0);
        return Math.round(promedio * 10) / 10.0;
    }

    /** Los que más eventos jugaron; a igual cantidad, por nombre. */
    private static List<Habitual> habituales(Map<Long, Integer> eventosPorPersona, Unidos unidos) {
        Collator orden = Collator.getInstance(Locale.forLanguageTag("es-AR"));
        orden.setStrength(Collator.PRIMARY);
        return eventosPorPersona.entrySet().stream()
                .map(e -> {
                    Jugador j = unidos.principal().get(e.getKey());
                    return new Habitual(new JugadorRef(e.getKey(), j == null ? "?" : j.getNombre()), e.getValue());
                })
                .sorted(Comparator.comparingInt(Habitual::eventos).reversed()
                        .thenComparing(h -> h.jugador().nombre(), orden))
                .limit(MAXIMO_HABITUALES)
                .toList();
    }
}
