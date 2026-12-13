package com.lairen.torneo.service;

import com.lairen.torneo.dto.EstadisticasTiendaResponse;
import com.lairen.torneo.dto.EstadisticasTiendaResponse.AsistenciaFecha;
import com.lairen.torneo.dto.EstadisticasTiendaResponse.Habitual;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.ResultadoFecha;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.ResultadoFechaRepository;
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
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Asistencia y jugadores de una tienda, para su panel. */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class EstadisticasTiendaService {

    static final int MAXIMO_HABITUALES = 10;

    private final FechaRepository fechas;
    private final ResultadoFechaRepository resultados;
    private final JugadorRepository jugadores;

    public EstadisticasTiendaResponse de(long tiendaId) {
        // de la más vieja a la más nueva, para saber quién vino por primera vez
        List<Fecha> todas = fechas.listarDeTienda(tiendaId).reversed();
        List<Fecha> jugadas = todas.stream()
                .filter(f -> f.getEstado() == EstadoFecha.TERMINADA || f.getEstado() == EstadoFecha.EN_CURSO)
                .toList();
        int noJugadas = (int) todas.stream().filter(f -> f.getEstado() == EstadoFecha.NO_JUGADA).count();

        Map<Long, Jugador> principal = principales();
        Map<Long, Set<Long>> personasPorFecha = new HashMap<>();
        for (ResultadoFecha r : resultados.listarPorFechas(jugadas.stream().map(Fecha::getId).toList())) {
            Jugador persona = principal.getOrDefault(r.getJugador().getId(), r.getJugador());
            personasPorFecha.computeIfAbsent(r.getFecha().getId(), id -> new HashSet<>()).add(persona.getId());
        }

        Set<Long> yaVinieron = new LinkedHashSet<>();
        Map<Long, Integer> fechasPorPersona = new HashMap<>();
        List<AsistenciaFecha> asistencia = new ArrayList<>();
        for (Fecha f : jugadas) {
            Set<Long> personas = personasPorFecha.getOrDefault(f.getId(), Set.of());
            int nuevos = 0;
            for (Long persona : personas) {
                if (yaVinieron.add(persona)) {
                    nuevos++;
                }
                fechasPorPersona.merge(persona, 1, Integer::sum);
            }
            asistencia.add(new AsistenciaFecha(f.getId(), f.getSemana().getNumero(), f.getDia(), personas.size(), nuevos));
        }

        double promedio = asistencia.isEmpty() ? 0
                : Math.round(asistencia.stream().mapToInt(AsistenciaFecha::jugadores).average().orElse(0) * 10) / 10.0;
        int maxima = asistencia.stream().mapToInt(AsistenciaFecha::jugadores).max().orElse(0);

        Map<Long, Jugador> porId = principal.values().stream().distinct()
                .collect(Collectors.toMap(Jugador::getId, Function.identity(), (a, b) -> a));
        Collator orden = Collator.getInstance(Locale.forLanguageTag("es-AR"));
        orden.setStrength(Collator.PRIMARY);
        List<Habitual> habituales = fechasPorPersona.entrySet().stream()
                .map(e -> {
                    Jugador j = porId.get(e.getKey());
                    return new Habitual(new JugadorRef(e.getKey(), j == null ? "?" : j.getNombre()), e.getValue());
                })
                .sorted(Comparator.comparingInt(Habitual::fechas).reversed()
                        .thenComparing(h -> h.jugador().nombre(), orden))
                .limit(MAXIMO_HABITUALES)
                .toList();

        return new EstadisticasTiendaResponse(jugadas.size(), noJugadas, yaVinieron.size(), promedio, maxima,
                asistencia, habituales);
    }

    /** Para cada jugador, su principal (él mismo si no está unido a nadie). */
    private Map<Long, Jugador> principales() {
        return Jugador.principales(jugadores.listarTodos());
    }
}
