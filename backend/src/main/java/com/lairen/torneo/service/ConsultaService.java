package com.lairen.torneo.service;

import java.util.EnumSet;
import java.util.Arrays;
import com.lairen.torneo.dto.publico.Balance;
import com.lairen.torneo.dto.publico.EventoDetalleResponse;
import com.lairen.torneo.dto.publico.EventoDetalleResponse.FilaStanding;
import com.lairen.torneo.dto.publico.EventoDetalleResponse.Ronda;
import com.lairen.torneo.dto.publico.EventoPublicaResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.PremioEvento;
import com.lairen.torneo.entity.TipoSancion;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.InscripcionRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.PremioEventoRepository;
import com.lairen.torneo.repository.SancionRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consultas públicas (sin login) de tiendas, tablas y eventos. Las de jugadores están en
 * {@link JugadorConsultaService}. Los jugadores unidos se muestran siempre como su principal.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ConsultaService {

    private static final int MAXIMO_PALABRAS = 8;
    private static final int MAXIMO_BUSQUEDA = 50;

    private final EventoRepository eventos;
    private final JugadorRepository jugadores;
    private final ResultadoEventoRepository resultados;
    private final PartidoRepository partidos;
    private final PremioEventoRepository premios;
    private final SancionRepository sanciones;
    private final InscripcionRepository inscripciones;

    // ------------------------------------------------------------------ eventos

    /** Eventos, del más reciente al más viejo. Los filtros son opcionales. */
    public List<EventoPublicaResponse> eventos(Long tiendaId, EstadoEvento estado) {
        return listado(eventos.listarPublicados(tiendaId, estado == null ? EnumSet.allOf(EstadoEvento.class) : EnumSet.of(estado)));
    }

    /** Los próximos del inicio: los más cercanos, primero los de las tiendas que sigue. La provincia es opcional. */
    public List<EventoPublicaResponse> proximos(int cuantos, String provincia, List<Long> seguidas) {
        return listado(eventos.listarProximos(Math.clamp(cuantos, 1, MAXIMO_BUSQUEDA), provincia, seguidas));
    }

    /** Los que tienen todas esas palabras, sin importar tildes ni mayúsculas; los más recientes. */
    public List<EventoPublicaResponse> buscarEventos(String texto) {
        List<String> palabras = Arrays.stream(JugadorConsultaService.normalizar(texto).split("\\s+")).distinct()
                .limit(MAXIMO_PALABRAS).toList();
        return listado(eventos.buscarPublicados(palabras, MAXIMO_BUSQUEDA));
    }

    private List<EventoPublicaResponse> listado(List<Evento> lista) {
        Map<Long, Long> anotados = inscripciones.contarDeProximos(false);
        Map<Long, Long> espera = inscripciones.contarDeProximos(true);
        return lista.stream()
                .map(f -> f.getEstado() != EstadoEvento.PROXIMA ? EventoPublicaResponse.de(f)
                        : EventoPublicaResponse.de(f, anotados.getOrDefault(f.getId(), 0L), espera.getOrDefault(f.getId(), 0L)))
                .toList();
    }

    /** Standing y rondas de un evento (vista en vivo si está en curso). */
    public EventoDetalleResponse evento(long eventoId) {
        Evento evento = eventos.buscarConDetalle(eventoId).filter(Evento::isPublicado)
                .orElseThrow(() -> new NoEncontradoException("No existe el evento " + eventoId));
        Unidos unidos = Unidos.de(jugadores.listarUnidos());
        List<Partido> delEvento = partidos.listarPorEvento(eventoId);

        List<Ronda> rondas = rondas(delEvento, unidos);
        Integer rondaActual = rondas.isEmpty() ? null : rondas.getLast().ronda();
        List<PremioEvento> delEventoPremios = premios.listarPorEvento(eventoId);
        return new EventoDetalleResponse(EventoPublicaResponse.de(evento), rondaActual,
                standing(evento, delEvento, unidos, delEventoPremios), rondas,
                delEventoPremios.stream().map(PremioResponse::de).toList());
    }

    /** El standing guardado del evento, con el balance de cada uno y, al terminar, el premio que se lleva. */
    private List<FilaStanding> standing(Evento evento, List<Partido> delEvento, Unidos unidos, List<PremioEvento> premiosDelEvento) {
        boolean terminada = evento.getEstado() == EstadoEvento.TERMINADA;
        Set<Long> descalificados = sanciones.listarPorEvento(evento.getId()).stream()
                .filter(x -> x.getTipo() == TipoSancion.DESCALIFICACION).map(x -> x.getInscripcion().getJugador().getId())
                .collect(Collectors.toSet());
        Map<Long, Balance> balances = balancesPorCuenta(SituacionEvento.cerradas(delEvento)); // como los puntos: sin la ronda abierta
        Map<Long, String> subtipos = subtiposPublicos(evento);
        return resultados.listarPorEvento(evento.getId()).stream()
                .map(r -> new FilaStanding(r.getPosicion(), unidos.ref(r.getJugador()), r.getPuntos(),
                        r.getDatoOponente(), balances.getOrDefault(r.getJugador().getId(), Balance.VACIO),
                        subtipos.get(r.getJugador().getId()),
                        terminada && !descalificados.contains(r.getJugador().getId()) // B13: el descalificado no se lleva premios
                                ? premiosDe(r.getPosicion(), r.getJugador().getId(), premiosDelEvento) : List.of(),
                        descalificados.contains(r.getJugador().getId())))
                .toList();
    }

    /**
     * Lo que se lleva cada uno. B11: de la lista de la tienda, solo el primero que le toca (los ordena de
     * mejor a peor). B12: los del juez son otra lista y se suman: el primero por puesto más los aparte que le dio.
     */
    static List<String> premiosDe(int puesto, long jugadorId, List<PremioEvento> premiosDelEvento) {
        List<String> suyos = new ArrayList<>();
        primeroQueLeToca(puesto, premiosDelEvento.stream().filter(p -> !p.delJuez())).ifPresent(suyos::add);
        primeroQueLeToca(puesto, premiosDelEvento.stream().filter(PremioEvento::delJuez)).ifPresent(suyos::add);
        premiosDelEvento.stream().filter(p -> p.getJugador() != null && p.getJugador().getId() == jugadorId)
                .forEach(p -> suyos.add(p.getDescripcion()));
        return suyos;
    }

    private static Optional<String> primeroQueLeToca(int puesto, Stream<PremioEvento> lista) {
        return lista.filter(p -> p.incluye(puesto)).findFirst().map(PremioEvento::getDescripcion);
    }

    /** Los subtipos de cada mazo se hacen públicos cuando termina el evento (B8); la lista, nunca. */
    private Map<Long, String> subtiposPublicos(Evento evento) {
        if (!evento.isPideLista() || evento.getEstado() != EstadoEvento.TERMINADA) {
            return Map.of();
        }
        Map<Long, String> porJugador = new HashMap<>();
        inscripciones.listarDeEvento(evento.getId()).stream().filter(i -> i.getSubtipos() != null)
                .forEach(i -> porJugador.put(i.getJugador().getId(), i.getSubtipos()));
        return porJugador;
    }

    /** Victorias, empates y derrotas de cada cuenta en esos partidos. */
    private static Map<Long, Balance> balancesPorCuenta(List<Partido> partidos) {
        Map<Long, Balance> balances = new HashMap<>();
        for (Partido p : partidos) {
            for (Jugador j : new Jugador[] {p.getJugadorA(), p.getJugadorB()}) {
                if (j != null) {
                    VistaPartidos.sumar(balances, j.getId(), VistaPartidos.resultadoPara(p, Set.of(j.getId())));
                }
            }
        }
        return balances;
    }

    /** Las rondas en orden, cada una con sus mesas en el orden en que se armaron. */
    private static List<Ronda> rondas(List<Partido> delEvento, Unidos unidos) {
        Map<Integer, List<Partido>> porRonda = delEvento.stream()
                .collect(Collectors.groupingBy(Partido::getRonda, LinkedHashMap::new, Collectors.toList()));
        return porRonda.values().stream()
                .map(ps -> new Ronda(ps.getFirst().getRonda(), ps.getFirst().getEtiquetaRonda(), ps.stream()
                        .map(p -> VistaPartidos.delEvento(p, unidos))
                        .toList()))
                .toList();
    }
}
