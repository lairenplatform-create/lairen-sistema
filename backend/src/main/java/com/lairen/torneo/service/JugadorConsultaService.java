package com.lairen.torneo.service;

import java.util.LinkedHashSet;
import com.lairen.torneo.dto.publico.Balance;
import com.lairen.torneo.dto.publico.CaraACaraResponse;
import com.lairen.torneo.dto.publico.JugadorBusquedaResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.dto.publico.PartidoJugadorResponse;
import com.lairen.torneo.dto.publico.PerfilResponse;
import com.lairen.torneo.dto.publico.PerfilResponse.EventoJugado;
import com.lairen.torneo.dto.publico.PerfilResponse.PorTienda;
import com.lairen.torneo.dto.publico.PerfilResponse.SuLiga;
import com.lairen.torneo.dto.publico.ResultadoPartido;
import com.lairen.torneo.entity.DestinoPase;
import com.lairen.torneo.entity.EstadoEvento;
import com.lairen.torneo.entity.Entretienda;
import com.lairen.torneo.entity.Evento;
import com.lairen.torneo.entity.Liga;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.ResultadoEvento;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.entity.Usuario;
import com.lairen.torneo.repository.EventoRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.ResultadoEventoRepository;
import com.lairen.torneo.repository.EntretiendaRepository;
import com.lairen.torneo.repository.UsuarioRepository;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.FilaTabla.EventoDeJugador;
import com.lairen.torneo.service.tabla.FilaTablaGeneral;
import java.text.Normalizer;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;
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
    private final EntretiendaRepository entretiendas;
    private final EventoRepository eventos;
    private final JugadorRepository jugadores;
    private final PartidoRepository partidos;
    private final ResultadoEventoRepository resultados;
    private final PaseService pases;
    private final LigaService ligas;
    private final UsuarioRepository usuarios;

    // ---------------------------------------------------------------- buscador

    /** Busca por nombre sin importar mayúsculas ni acentos. Sin texto, devuelve los primeros de la general. */
    public List<JugadorBusquedaResponse> buscar(String texto) {
        List<FilaTablaGeneral> general = tablas.tablaGeneral(entretiendas.ultimo().orElse(null)).filas();
        if (texto == null || texto.isBlank()) {
            return general.stream()
                    .limit(MAXIMO_BUSQUEDA)
                    .map(f -> new JugadorBusquedaResponse(f.jugadorId(), f.nombre(), f.posicion(), f.total(), null))
                    .toList();
        }
        Map<Long, FilaTablaGeneral> porJugador = porJugador(general);
        String buscado = normalizar(texto);
        List<JugadorBusquedaResponse> encontrados = jugadores.buscarPorNombre(buscado).stream()
                .map(j -> {
                    FilaTablaGeneral fila = porJugador.get(j.getId());
                    return new JugadorBusquedaResponse(j.getId(), j.getNombre(),
                            fila == null ? null : fila.posicion(), fila == null ? 0 : fila.total(), null);
                })
                .sorted(Comparator.comparing(JugadorBusquedaResponse::posicionGeneral,
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(JugadorBusquedaResponse::nombre, String.CASE_INSENSITIVE_ORDER))
                .limit(MAXIMO_BUSQUEDA)
                .toList();
        return conLugar(encontrados);
    }

    /** Dónde juega cada uno, si lo cargó y lo muestra. */
    private List<JugadorBusquedaResponse> conLugar(List<JugadorBusquedaResponse> encontrados) {
        Map<Long, String> lugares = new HashMap<>();
        usuarios.listarPorJugadores(encontrados.stream().map(JugadorBusquedaResponse::id).toList()).stream()
                .filter(Usuario::isVerLugar)
                .forEach(u -> lugares.put(u.getJugador().getId(), Stream.of(u.getProvincia(),
                                u.getTiendaSiempre() == null ? null : "juega en " + u.getTiendaSiempre().getNombre())
                        .filter(Objects::nonNull).collect(Collectors.joining(", "))));
        return encontrados.stream().map(j -> new JugadorBusquedaResponse(j.id(), j.nombre(), j.posicionGeneral(),
                j.totalGeneral(), lugares.get(j.id()))).toList();
    }

    static String normalizar(String texto) {
        return Normalizer.normalize(Objects.requireNonNullElse(texto, ""), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .trim();
    }

    // ------------------------------------------------------------------ perfil

    /** Lo que quien mira puede ver de un jugador: todo si es él o un admin; si no, lo que eligió mostrar. */
    private record Visible(boolean resultados, boolean rivales, boolean lugar) {
    }

    private Visible visible(List<Usuario> suyas, Long quienMira) {
        if (quienMira != null && (suyas.stream().anyMatch(u -> u.getId().equals(quienMira))
                || usuarios.buscarPorId(quienMira).filter(Usuario::esAdmin).isPresent())) {
            return new Visible(true, true, true);
        }
        return new Visible(suyas.stream().allMatch(Usuario::isVerResultados), suyas.stream().allMatch(Usuario::isVerRivales),
                suyas.stream().allMatch(Usuario::isVerLugar));
    }

    /**
     * Perfil del jugador; si la cuenta está unida a otra, el del principal. La tabla es la del último Entretienda.
     *
     * @param quienMira el usuario logueado, o null
     */
    public PerfilResponse perfil(long jugadorId, Long quienMira) {
        Unidos unidos = unidos(jugadorId);
        Jugador jugador = unidos.principalDe(jugadorId);
        Set<Long> cuentas = unidos.cuentasDe(jugador);
        Entretienda entretienda = entretiendas.ultimo().orElse(null);
        FilaTablaGeneral general = porJugador(tablas.tablaGeneral(entretienda).filas()).get(jugador.getId());
        List<Evento> fechas = entretienda == null || entretienda.getLigas().isEmpty() ? List.of()
                : eventos.listarFechasDeLigas(entretienda.getLigas().stream().map(Liga::getId).toList());

        List<Partido> suyos = partidos.listarDeJugadores(cuentas);
        Balance total = Balance.VACIO;
        for (Partido p : suyos) {
            total = total.sumar(VistaPartidos.resultadoPara(p, cuentas));
        }
        List<EventoJugado> historial = historial(cuentas, balancesPorEvento(suyos, cuentas), descartadas(general));
        historial.sort(Comparator.comparing(EventoJugado::dia, Comparator.nullsFirst(Comparator.<LocalDate>naturalOrder()))
                .thenComparing(EventoJugado::eventoId).reversed());

        List<Usuario> suyas = usuarios.listarPorJugadores(cuentas);
        Visible ve = visible(suyas, quienMira);
        // si se unieron dos cuentas, los datos de la persona son los del principal
        Usuario cuenta = suyas.stream().filter(u -> u.getJugador().equals(jugador)).findFirst()
                .orElse(suyas.isEmpty() ? null : suyas.getFirst());
        return new PerfilResponse(jugador.getId(), jugador.getNombre(),
                general == null ? null : general.posicion(),
                general == null ? 0 : general.total(),
                general == null ? null : general.promedioOponente(),
                general == null ? 0 : general.eventosJugados(), disputadas(fechas),
                ve.resultados() ? total : Balance.VACIO, ve.resultados() ? total.porcentajeVictorias() : null,
                ve.resultados() && ve.lugar() ? porTienda(fechas, historial) : List.of(),
                ve.resultados() ? historial : List.of(),
                pases.motivosDe(cuentas, DestinoPase.NACIONAL), pases.motivosDe(cuentas, DestinoPase.CONCLAVE),
                pases.conClasificatorioGratis(Instant.MAX).containsKey(jugador.getId()),
                pases.puestoEnNacional(cuentas),
                cuenta == null ? null : cuenta.rutaFoto(),
                cuenta == null || !ve.lugar() ? null : cuenta.getProvincia(),
                cuenta == null || !ve.lugar() || cuenta.getTiendaSiempre() == null ? null : cuenta.getTiendaSiempre().getId(),
                ve.resultados(), ve.rivales(), pases.temporadaDe(cuentas),
                ve.resultados() ? susLigas(jugador.getId(), cuentas, entretienda, general) : List.of());
    }

    /** Su puesto en cada liga que jugó, la más reciente primero, y en el Entretienda. */
    // shortcut: calcula la tabla entera de cada liga que jugó, guardarlas cuando alguien junte decenas
    private List<SuLiga> susLigas(long jugadorId, Set<Long> cuentas, Entretienda entretienda, FilaTablaGeneral general) {
        List<SuLiga> suyas = new ArrayList<>(resultados.listarDeJugadores(cuentas).stream().map(r -> r.getEvento().getLiga())
                .filter(l -> l != null && l.aprobada()).distinct().sorted(Comparator.comparing(Liga::getId).reversed())
                .flatMap(l -> suLiga(jugadorId, l).stream()).toList());
        if (general != null) {
            suyas.add(new SuLiga(entretienda.getNombre(), entretienda.getLigas().stream().map(l -> l.getTienda().getNombre()).distinct().toList(),
                    general.total(), general.posicion(), false, null, null));
        }
        return suyas;
    }

    private Optional<SuLiga> suLiga(long jugadorId, Liga liga) {
        List<LocalDate> dias = eventos.listarFechasDe(liga.getId()).stream().map(Evento::getDia).filter(Objects::nonNull).sorted().toList();
        return ligas.tabla(liga.getId()).filas().stream().filter(f -> f.jugadorId() == jugadorId).findFirst()
                .map(f -> new SuLiga(liga.getNombre(), List.of(liga.getTienda().getNombre()), f.total(), f.posicion(),
                        liga.cerrada() && f.posicion() == 1, dias.isEmpty() ? null : dias.getFirst(), dias.isEmpty() ? null : dias.getLast()));
    }

    /** Fechas del Entretienda que se jugaron: terminadas o en curso. */
    private static int disputadas(List<Evento> fechas) {
        return (int) fechas.stream()
                .filter(f -> f.getEstado() == EstadoEvento.TERMINADA || f.getEstado() == EstadoEvento.EN_CURSO).count();
    }

    private static Map<Long, Balance> balancesPorEvento(List<Partido> suyos, Set<Long> cuentas) {
        Map<Long, Balance> porEvento = new HashMap<>();
        suyos.forEach(p -> VistaPartidos.sumar(porEvento, p.getEvento().getId(), VistaPartidos.resultadoPara(p, cuentas)));
        return porEvento;
    }

    /** Los eventos que se le descartan en la general. */
    private static Set<Long> descartadas(FilaTablaGeneral general) {
        return general == null ? Set.of() : general.semanas().stream().flatMap(s -> s.eventos().stream())
                .filter(EventoDeJugador::descartada).map(EventoDeJugador::eventoId).collect(Collectors.toSet());
    }

    /** Todos los eventos que jugó, con el balance de sus partidas y si la general se lo descarta. */
    private List<EventoJugado> historial(Set<Long> cuentas, Map<Long, Balance> balancePorEvento, Set<Long> descartadas) {
        List<ResultadoEvento> suyos = resultados.listarDeJugadores(cuentas);
        Map<Long, Integer> jugaron = suyos.isEmpty() ? Map.of() : resultados.contarPorEvento(suyos.stream().map(r -> r.getEvento().getId()).toList());
        return new ArrayList<>(suyos.stream().map(r -> {
            Evento f = r.getEvento();
            return new EventoJugado(f.getId(), f.getTienda().getId(), f.getTienda().getNombre(), f.getDia(),
                    f.getEstado(), r.getPosicion(), r.getPuntos(), balancePorEvento.getOrDefault(f.getId(), Balance.VACIO),
                    descartadas.contains(f.getId()), f.getTipo(), f.getNombre(),
                    jugaron.getOrDefault(f.getId(), 0), f.getLiga() != null);
        }).toList());
    }

    /** Puntos brutos en cada tienda del Entretienda y qué parte del total son. */
    private static List<PorTienda> porTienda(List<Evento> fechas, List<EventoJugado> historial) {
        Set<Long> delEntretienda = fechas.stream().map(Evento::getId).collect(Collectors.toSet());
        Map<Long, Integer> brutos = historial.stream().filter(e -> delEntretienda.contains(e.eventoId()))
                .collect(Collectors.groupingBy(EventoJugado::tiendaId, Collectors.summingInt(EventoJugado::puntos)));
        int totalBrutos = brutos.values().stream().mapToInt(Integer::intValue).sum();
        Map<Long, String> tiendas = new LinkedHashMap<>();
        fechas.forEach(f -> tiendas.putIfAbsent(f.getTienda().getId(), f.getTienda().getNombre()));
        return tiendas.entrySet().stream().map(t -> {
            int puntos = brutos.getOrDefault(t.getKey(), 0);
            return new PorTienda(t.getKey(), t.getValue(), puntos,
                    totalBrutos == 0 ? null : Math.round(puntos * 1000.0 / totalBrutos) / 10.0);
        }).toList();
    }

    // ---------------------------------------------------- partidos y cara a cara

    /** Enfrentamientos del jugador (de todas sus cuentas), filtrables por tienda y/o por evento. Vacío si no los muestra. */
    public List<PartidoJugadorResponse> partidos(long jugadorId, Long tiendaId, Long eventoId, Long quienMira) {
        Unidos unidos = unidos(jugadorId);
        Set<Long> cuentas = unidos.cuentasDe(unidos.principalDe(jugadorId));
        if (!visible(usuarios.listarPorJugadores(cuentas), quienMira).rivales()) {
            return List.of();
        }
        return partidos.listarDeJugadores(cuentas).stream()
                .filter(p -> tiendaId == null || p.getEvento().getTienda().getId().equals(tiendaId))
                .filter(p -> eventoId == null || p.getEvento().getId().equals(eventoId))
                .map(p -> VistaPartidos.desde(p, cuentas, unidos))
                .toList();
    }

    /** Historial entre dos jugadores. Si alguno no muestra sus rivales, lo ven solo ellos dos y los admins. */
    public CaraACaraResponse caraACara(long jugadorId, long rivalId, Long quienMira) {
        Unidos unidos = unidos(jugadorId, rivalId);
        Jugador jugador = unidos.principalDe(jugadorId);
        Jugador rival = unidos.principalDe(rivalId);
        if (jugador.equals(rival)) {
            throw new DatoInvalidoException("Son el mismo jugador");
        }
        Set<Long> cuentasJugador = unidos.cuentasDe(jugador);
        Set<Long> cuentasRival = unidos.cuentasDe(rival);
        List<Usuario> losDos = usuarios.listarPorJugadores(Stream.concat(cuentasJugador.stream(), cuentasRival.stream()).toList());
        if (!visible(losDos, quienMira).rivales()) {
            throw new SinPermisoException("Uno de los dos eligió no mostrar cómo le fue contra cada rival.");
        }

        List<Partido> entreEllos = partidos.listarDeJugadores(cuentasJugador).stream()
                .filter(p -> p.getJugadorB() != null)
                .filter(p -> cuentasRival.contains(p.getJugadorA().getId())
                        || cuentasRival.contains(p.getJugadorB().getId()))
                .toList();
        Map<ResultadoPartido, Long> conteo = entreEllos.stream()
                .collect(Collectors.groupingBy(p -> VistaPartidos.resultadoPara(p, cuentasJugador), Collectors.counting()));

        Map<Long, FilaTablaGeneral> general = porJugador(tablas.tablaGeneral(entretiendas.ultimo().orElse(null)).filas());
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

    /** Las uniones, y esos jugadores con su principal: sin leer a todos los del país. */
    private Unidos unidos(Long... ids) {
        Set<Jugador> suyos = new LinkedHashSet<>(jugadores.listarUnidos());
        Stream.of(ids).flatMap(id -> jugadores.buscarPorId(id).stream()).forEach(suyos::add);
        List.copyOf(suyos).stream().map(Jugador::getUnidoA).filter(Objects::nonNull).forEach(suyos::add);
        return Unidos.de(List.copyOf(suyos));
    }

    private static Map<Long, FilaTablaGeneral> porJugador(List<FilaTablaGeneral> filas) {
        return filas.stream().collect(Collectors.toMap(FilaTablaGeneral::jugadorId, Function.identity()));
    }
}
