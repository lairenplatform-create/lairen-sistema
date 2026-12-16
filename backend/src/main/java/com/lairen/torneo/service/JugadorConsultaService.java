package com.lairen.torneo.service;

import com.lairen.torneo.dto.publico.Balance;
import com.lairen.torneo.dto.publico.CaraACaraResponse;
import com.lairen.torneo.dto.publico.JugadorBusquedaResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.dto.publico.PartidoJugadorResponse;
import com.lairen.torneo.dto.publico.PerfilResponse;
import com.lairen.torneo.dto.publico.PerfilResponse.EventoJugado;
import com.lairen.torneo.dto.publico.PerfilResponse.PorTienda;
import com.lairen.torneo.dto.publico.ResultadoPartido;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.FilaTabla.EventoDeJugador;
import com.lairen.torneo.service.tabla.FilaTablaGeneral;
import java.text.Normalizer;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consultas públicas (sin login) de jugadores: buscador, perfil, partidos y cara a cara.
 *
 * Los jugadores unidos (merge) se muestran siempre como su principal: en las referencias, en el
 * perfil (que junta los resultados de todas sus cuentas) y en el cara a cara.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class JugadorConsultaService {

    static final int MAXIMO_BUSQUEDA = 20;

    private final TablaService tablas;
    private final TiendaRepository tiendas;
    private final EventoRepository eventos;
    private final JugadorRepository jugadores;
    private final PartidoRepository partidos;
    private final ResultadoEventoRepository resultados;

    // ---------------------------------------------------------------- buscador

    /** Busca por nombre sin importar mayúsculas ni acentos. Sin texto, devuelve los primeros de la general. */
    public List<JugadorBusquedaResponse> buscar(String texto) {
        List<FilaTablaGeneral> general = tablas.tablaGeneral().filas();
        if (texto == null || texto.isBlank()) {
            return general.stream()
                    .limit(MAXIMO_BUSQUEDA)
                    .map(f -> new JugadorBusquedaResponse(f.jugadorId(), f.nombre(), f.posicion(), f.total()))
                    .toList();
        }
        Map<Long, FilaTablaGeneral> porJugador = porJugador(general);
        String buscado = normalizar(texto);
        return jugadores.listarTodos().stream()
                .filter(j -> j.getUnidoA() == null)
                .filter(j -> normalizar(j.getNombre()).contains(buscado))
                .map(j -> {
                    FilaTablaGeneral fila = porJugador.get(j.getId());
                    return new JugadorBusquedaResponse(j.getId(), j.getNombre(),
                            fila == null ? null : fila.posicion(), fila == null ? 0 : fila.total());
                })
                .sorted(Comparator.comparing(JugadorBusquedaResponse::posicionGeneral,
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(JugadorBusquedaResponse::nombre, String.CASE_INSENSITIVE_ORDER))
                .limit(MAXIMO_BUSQUEDA)
                .toList();
    }

    static String normalizar(String texto) {
        return Normalizer.normalize(Objects.requireNonNullElse(texto, ""), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .trim();
    }

    // ------------------------------------------------------------------ perfil

    /** Perfil del jugador; si la cuenta está unida a otra, el del principal. */
    public PerfilResponse perfil(long jugadorId) {
        Unidos unidos = Unidos.de(jugadores.listarTodos());
        Jugador jugador = unidos.principalDe(jugadorId);
        Set<Long> cuentas = unidos.cuentasDe(jugador);
        FilaTablaGeneral general = porJugador(tablas.tablaGeneral().filas()).get(jugador.getId());
        Map<Long, Evento> eventoPorId = eventos.listarDeLaLiga().stream()
                .collect(Collectors.toMap(Evento::getId, Function.identity()));

        List<Partido> suyos = partidos.listarDeJugadores(cuentas);
        Balance total = Balance.VACIO;
        for (Partido p : suyos) {
            total = total.sumar(VistaPartidos.resultadoPara(p, cuentas));
        }
        Map<Long, Balance> balances = balancesPorEvento(suyos, cuentas);
        List<EventoJugado> deLaLiga = historial(general, eventoPorId, balances);
        List<EventoJugado> historial = new ArrayList<>(deLaLiga);
        historial.addAll(fueraDeLaLiga(cuentas, balances));
        historial.sort(Comparator.comparing(EventoJugado::dia, Comparator.nullsFirst(Comparator.<LocalDate>naturalOrder())).reversed());

        return new PerfilResponse(jugador.getId(), jugador.getNombre(),
                general == null ? null : general.posicion(),
                general == null ? 0 : general.total(),
                general == null ? null : general.promedioOponente(),
                general == null ? 0 : general.eventosJugados(), disputadas(eventoPorId.values()),
                total, total.porcentajeVictorias(), porTienda(jugador, deLaLiga), historial);
    }

    /** Eventos que se jugaron en el torneo: terminados o en curso. */
    private static int disputadas(Iterable<Evento> todas) {
        int n = 0;
        for (Evento f : todas) {
            if (f.getEstado() == EstadoEvento.TERMINADA || f.getEstado() == EstadoEvento.EN_CURSO) {
                n++;
            }
        }
        return n;
    }

    private static Map<Long, Balance> balancesPorEvento(List<Partido> suyos, Set<Long> cuentas) {
        Map<Long, Balance> porEvento = new HashMap<>();
        suyos.forEach(p -> VistaPartidos.sumar(porEvento, p.getEvento().getId(), VistaPartidos.resultadoPara(p, cuentas)));
        return porEvento;
    }

    /** Los eventos que jugó (sin las ausencias), de la más reciente a la más vieja. */
    private static List<EventoJugado> historial(FilaTablaGeneral general, Map<Long, Evento> eventoPorId,
                                               Map<Long, Balance> balancePorEvento) {
        if (general == null) {
            return List.of();
        }
        List<EventoJugado> historial = new ArrayList<>();
        for (FilaTablaGeneral.SemanaDeJugador semana : general.semanas()) {
            for (EventoDeJugador fd : semana.eventos()) {
                if (!fd.ausente()) {
                    Evento f = eventoPorId.get(fd.eventoId());
                    historial.add(new EventoJugado(f.getId(), f.getSemana().getNumero(), f.getTienda().getId(),
                            f.getTienda().getNombre(), f.getDia(), f.getEstado(), fd.posicion(), fd.puntos(),
                            balancePorEvento.getOrDefault(f.getId(), Balance.VACIO), fd.descartada(), f.getTipo(), null));
                }
            }
        }
        Collections.reverse(historial);
        return historial;
    }

    /** Torneos y especiales que jugó (B6): no suman en las tablas, pero van al historial. */
    private List<EventoJugado> fueraDeLaLiga(Set<Long> cuentas, Map<Long, Balance> balancePorEvento) {
        return resultados.listarFueraDeLaLiga(cuentas).stream().map(r -> {
            Evento f = r.getEvento();
            return new EventoJugado(f.getId(), null, f.getTienda().getId(), f.getTienda().getNombre(), f.getDia(),
                    f.getEstado(), r.getPosicion(), r.getPuntos(), balancePorEvento.getOrDefault(f.getId(), Balance.VACIO),
                    false, f.getTipo(), f.getNombre());
        }).toList();
    }

    /** Puntos brutos en cada tienda, qué parte del total son, y su puesto en la tabla de esa tienda. */
    private List<PorTienda> porTienda(Jugador jugador, List<EventoJugado> historial) {
        Map<Long, Integer> brutos = historial.stream()
                .collect(Collectors.groupingBy(EventoJugado::tiendaId, Collectors.summingInt(EventoJugado::puntos)));
        int totalBrutos = brutos.values().stream().mapToInt(Integer::intValue).sum();
        return tiendas.listarDelTorneo().stream()
                .map(t -> {
                    int puntos = brutos.getOrDefault(t.getId(), 0);
                    FilaTabla fila = filaEnTienda(t, jugador);
                    return new PorTienda(t.getId(), t.getNombre(), puntos,
                            totalBrutos == 0 ? null : Math.round(puntos * 1000.0 / totalBrutos) / 10.0,
                            fila == null ? 0 : fila.total(), fila == null ? null : fila.posicion());
                })
                .toList();
    }

    private FilaTabla filaEnTienda(Tienda tienda, Jugador jugador) {
        return tablas.tablaTienda(tienda.getId()).filas().stream()
                .filter(f -> f.jugadorId() == jugador.getId())
                .findFirst()
                .orElse(null);
    }

    // ---------------------------------------------------- partidos y cara a cara

    /** Enfrentamientos del jugador (de todas sus cuentas), filtrables por tienda y/o por evento. */
    public List<PartidoJugadorResponse> partidos(long jugadorId, Long tiendaId, Long eventoId) {
        Unidos unidos = Unidos.de(jugadores.listarTodos());
        Set<Long> cuentas = unidos.cuentasDe(unidos.principalDe(jugadorId));
        return partidos.listarDeJugadores(cuentas).stream()
                .filter(p -> tiendaId == null || p.getEvento().getTienda().getId().equals(tiendaId))
                .filter(p -> eventoId == null || p.getEvento().getId().equals(eventoId))
                .map(p -> VistaPartidos.desde(p, cuentas, unidos))
                .toList();
    }

    /** Historial entre dos jugadores. */
    public CaraACaraResponse caraACara(long jugadorId, long rivalId) {
        Unidos unidos = Unidos.de(jugadores.listarTodos());
        Jugador jugador = unidos.principalDe(jugadorId);
        Jugador rival = unidos.principalDe(rivalId);
        if (jugador.equals(rival)) {
            throw new DatoInvalidoException("Son el mismo jugador");
        }
        Set<Long> cuentasJugador = unidos.cuentasDe(jugador);
        Set<Long> cuentasRival = unidos.cuentasDe(rival);

        List<Partido> entreEllos = partidos.listarDeJugadores(cuentasJugador).stream()
                .filter(p -> p.getJugadorB() != null)
                .filter(p -> cuentasRival.contains(p.getJugadorA().getId())
                        || cuentasRival.contains(p.getJugadorB().getId()))
                .toList();
        Map<ResultadoPartido, Long> conteo = entreEllos.stream()
                .collect(Collectors.groupingBy(p -> VistaPartidos.resultadoPara(p, cuentasJugador), Collectors.counting()));

        Map<Long, FilaTablaGeneral> general = porJugador(tablas.tablaGeneral().filas());
        return new CaraACaraResponse(
                lado(jugador, conteo.getOrDefault(ResultadoPartido.VICTORIA, 0L), general.get(jugador.getId())),
                lado(rival, conteo.getOrDefault(ResultadoPartido.DERROTA, 0L), general.get(rival.getId())),
                conteo.getOrDefault(ResultadoPartido.EMPATE, 0L).intValue(),
                entreEllos.stream().map(p -> VistaPartidos.desde(p, cuentasJugador, unidos)).toList());
    }

    private static CaraACaraResponse.Lado lado(Jugador j, long victorias, FilaTablaGeneral fila) {
        return new CaraACaraResponse.Lado(new JugadorRef(j.getId(), j.getNombre()), (int) victorias,
                fila == null ? null : fila.posicion(), fila == null ? 0 : fila.total());
    }

    private static Map<Long, FilaTablaGeneral> porJugador(List<FilaTablaGeneral> filas) {
        return filas.stream().collect(Collectors.toMap(FilaTablaGeneral::jugadorId, Function.identity()));
    }
}
