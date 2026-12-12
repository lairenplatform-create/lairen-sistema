package com.lairen.torneo.service;

import com.lairen.torneo.dto.publico.Balance;
import com.lairen.torneo.dto.publico.CaraACaraResponse;
import com.lairen.torneo.dto.publico.FechaDetalleResponse;
import com.lairen.torneo.dto.publico.FechaDetalleResponse.FilaStanding;
import com.lairen.torneo.dto.publico.FechaDetalleResponse.Ronda;
import com.lairen.torneo.dto.publico.FechaPublicaResponse;
import com.lairen.torneo.dto.publico.JugadorBusquedaResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.dto.publico.PartidoJugadorResponse;
import com.lairen.torneo.dto.publico.PartidoResponse;
import com.lairen.torneo.dto.publico.PerfilResponse;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.dto.publico.PerfilResponse.FechaJugada;
import com.lairen.torneo.dto.publico.PerfilResponse.PorTienda;
import com.lairen.torneo.dto.publico.ResultadoPartido;
import com.lairen.torneo.dto.publico.TablaResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.PremioFechaRepository;
import com.lairen.torneo.repository.ResultadoFechaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.FilaTabla.FechaDeJugador;
import com.lairen.torneo.service.tabla.FilaTablaGeneral;
import com.lairen.torneo.service.tabla.TablaGeneral;
import com.lairen.torneo.service.tabla.TablaTienda;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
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
 * Consultas de la API pública (sin login): tablas, fechas, perfil, partidos, cara a cara y buscador.
 *
 * Los jugadores unidos (merge) se muestran siempre como su principal: en las referencias, en el
 * perfil (que junta los resultados de todas sus cuentas) y en el cara a cara.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ConsultaService {

    static final int MAXIMO_BUSQUEDA = 20;

    private final TablaService tablas;
    private final TiendaRepository tiendas;
    private final FechaRepository fechas;
    private final JugadorRepository jugadores;
    private final ResultadoFechaRepository resultados;
    private final PartidoRepository partidos;
    private final PremioFechaRepository premios;

    // ------------------------------------------------------------------ tablas

    public List<TiendaResponse> tiendas() {
        return tiendas.listarTodos().stream()
                .map(TiendaResponse::de)
                .toList();
    }

    public TablaResponse tablaGeneral() {
        TablaGeneral tabla = tablas.tablaGeneral();
        return new TablaResponse(null, null, null, tabla.provisoria(), tabla.filas().stream()
                .map(f -> new TablaResponse.Fila(f.posicion(), new JugadorRef(f.jugadorId(), f.nombre()),
                        f.fechasJugadas(), f.total(), f.promedioOponente()))
                .toList());
    }

    public TablaResponse tablaTienda(long tiendaId) {
        TablaTienda tabla = tablas.tablaTienda(tiendaId);
        return new TablaResponse(tabla.tiendaId(), tabla.tienda(), tabla.regla(), tabla.provisoria(),
                tabla.filas().stream()
                        .map(f -> new TablaResponse.Fila(f.posicion(), new JugadorRef(f.jugadorId(), f.nombre()),
                                f.fechasJugadas(), f.total(), f.promedioOponente()))
                        .toList());
    }

    // ------------------------------------------------------------------ fechas

    /** Fechas, de la más reciente a la más vieja. Los filtros son opcionales. */
    public List<FechaPublicaResponse> fechas(Long tiendaId, Integer semana, EstadoFecha estado) {
        List<Fecha> todas = new ArrayList<>(fechas.listarTodasEnOrden());
        Collections.reverse(todas);
        return todas.stream()
                .filter(f -> tiendaId == null || f.getTienda().getId().equals(tiendaId))
                .filter(f -> semana == null || f.getSemana().getNumero().equals(semana))
                .filter(f -> estado == null || f.getEstado() == estado)
                .map(FechaPublicaResponse::de)
                .toList();
    }

    /** Standing y rondas de una fecha (vista en vivo si está en curso). */
    public FechaDetalleResponse fecha(long fechaId) {
        Fecha fecha = fechas.buscarConDetalle(fechaId)
                .orElseThrow(() -> new NoEncontradoException("No existe la fecha " + fechaId));
        Map<Long, Jugador> principal = principales();
        List<Partido> deLaFecha = partidos.listarPorFecha(fechaId);

        // balance de cada cuenta en esta fecha
        Map<Long, Balance> balances = new HashMap<>();
        for (Partido p : deLaFecha) {
            sumar(balances, p.getJugadorA().getId(), resultadoPara(p, Set.of(p.getJugadorA().getId())));
            if (p.getJugadorB() != null) {
                sumar(balances, p.getJugadorB().getId(), resultadoPara(p, Set.of(p.getJugadorB().getId())));
            }
        }

        List<FilaStanding> standing = resultados.listarPorFecha(fechaId).stream()
                .map(r -> new FilaStanding(r.getPosicion(), ref(principal, r.getJugador()), r.getPuntos(),
                        r.getDatoOponente(), balances.getOrDefault(r.getJugador().getId(), Balance.VACIO)))
                .toList();

        Map<Integer, List<Partido>> porRonda = deLaFecha.stream()
                .collect(Collectors.groupingBy(Partido::getRonda, LinkedHashMap::new, Collectors.toList()));
        List<Ronda> rondas = porRonda.values().stream()
                .map(ps -> new Ronda(ps.getFirst().getRonda(), ps.getFirst().getEtiquetaRonda(), ps.stream()
                        .sorted(Comparator.comparing(Partido::getMesa, Comparator.nullsLast(Comparator.naturalOrder())))
                        .map(p -> partidoDeLaFecha(p, principal))
                        .toList()))
                .toList();
        Integer rondaActual = rondas.isEmpty() ? null : rondas.getLast().ronda();

        List<PremioResponse> premiosDeLaFecha = premios.listarPorFecha(fechaId).stream().map(PremioResponse::de).toList();
        return new FechaDetalleResponse(FechaPublicaResponse.de(fecha), rondaActual, standing, rondas, premiosDeLaFecha);
    }

    // --------------------------------------------------------------- jugadores

    /** Busca por nombre sin importar mayúsculas ni acentos. Sin texto, devuelve los primeros de la general. */
    public List<JugadorBusquedaResponse> buscar(String texto) {
        Map<Long, FilaTablaGeneral> general = tablaGeneralPorJugador();
        if (texto == null || texto.isBlank()) {
            return tablas.tablaGeneral().filas().stream()
                    .limit(MAXIMO_BUSQUEDA)
                    .map(f -> new JugadorBusquedaResponse(f.jugadorId(), f.nombre(), f.posicion(), f.total()))
                    .toList();
        }
        String buscado = normalizar(texto);
        return jugadores.listarTodos().stream()
                .filter(j -> j.getUnidoA() == null)
                .filter(j -> normalizar(j.getNombre()).contains(buscado))
                .map(j -> {
                    FilaTablaGeneral fila = general.get(j.getId());
                    return new JugadorBusquedaResponse(j.getId(), j.getNombre(),
                            fila == null ? null : fila.posicion(), fila == null ? 0 : fila.total());
                })
                .sorted(Comparator.comparing(JugadorBusquedaResponse::posicionGeneral,
                                Comparator.nullsLast(Comparator.naturalOrder()))
                        .thenComparing(JugadorBusquedaResponse::nombre, String.CASE_INSENSITIVE_ORDER))
                .limit(MAXIMO_BUSQUEDA)
                .toList();
    }

    /** Perfil del jugador; si la cuenta está unida a otra, el del principal. */
    public PerfilResponse perfil(long jugadorId) {
        Map<Long, Jugador> principal = principales();
        Jugador jugador = principalDe(principal, jugadorId);
        Set<Long> cuentas = cuentasDe(principal, jugador);

        FilaTablaGeneral filaGeneral = tablaGeneralPorJugador().get(jugador.getId());
        Map<Long, Fecha> fechaPorId = fechas.listarTodasEnOrden().stream()
                .collect(Collectors.toMap(Fecha::getId, Function.identity()));
        int disputadas = (int) fechaPorId.values().stream()
                .filter(f -> f.getEstado() == EstadoFecha.TERMINADA || f.getEstado() == EstadoFecha.EN_CURSO)
                .count();

        // balance total y por fecha
        Balance total = Balance.VACIO;
        Map<Long, Balance> porFecha = new HashMap<>();
        for (Partido p : partidos.listarDeJugadores(cuentas)) {
            ResultadoPartido resultado = resultadoPara(p, cuentas);
            total = total.sumar(resultado);
            sumar(porFecha, p.getFecha().getId(), resultado);
        }

        // tablas de cada tienda: total, posición y fechas descartadas ahí
        List<Tienda> todasLasTiendas = tiendas.listarTodos();
        Map<Long, FilaTabla> filaPorTienda = new HashMap<>();
        Map<Long, Boolean> descartadaEnTienda = new HashMap<>();
        for (Tienda t : todasLasTiendas) {
            tablas.tablaTienda(t.getId()).filas().stream()
                    .filter(f -> f.jugadorId() == jugador.getId())
                    .findFirst()
                    .ifPresent(f -> {
                        filaPorTienda.put(t.getId(), f);
                        f.fechas().forEach(fd -> descartadaEnTienda.put(fd.fechaId(), fd.descartada()));
                    });
        }

        // historial: las fechas que jugó, de la más reciente a la más vieja
        List<FechaJugada> historial = new ArrayList<>();
        if (filaGeneral != null) {
            for (FilaTablaGeneral.SemanaDeJugador semana : filaGeneral.semanas()) {
                for (FechaDeJugador fd : semana.fechas()) {
                    if (fd.ausente()) {
                        continue;
                    }
                    Fecha f = fechaPorId.get(fd.fechaId());
                    historial.add(new FechaJugada(f.getId(), f.getSemana().getNumero(), f.getTienda().getId(),
                            f.getTienda().getNombre(), f.getDia(), f.getEstado(), fd.posicion(), fd.puntos(),
                            porFecha.getOrDefault(f.getId(), Balance.VACIO), fd.descartada(),
                            descartadaEnTienda.getOrDefault(f.getId(), false)));
                }
            }
            Collections.reverse(historial);
        }

        // puntos brutos por tienda
        Map<Long, Integer> brutos = historial.stream()
                .collect(Collectors.groupingBy(FechaJugada::tiendaId, Collectors.summingInt(FechaJugada::puntos)));
        int totalBrutos = brutos.values().stream().mapToInt(Integer::intValue).sum();
        List<PorTienda> porTienda = todasLasTiendas.stream()
                .map(t -> {
                    int puntos = brutos.getOrDefault(t.getId(), 0);
                    FilaTabla fila = filaPorTienda.get(t.getId());
                    return new PorTienda(t.getId(), t.getNombre(), puntos,
                            totalBrutos == 0 ? null : Math.round(puntos * 1000.0 / totalBrutos) / 10.0,
                            fila == null ? 0 : fila.total(), fila == null ? null : fila.posicion());
                })
                .toList();

        return new PerfilResponse(jugador.getId(), jugador.getNombre(),
                filaGeneral == null ? null : filaGeneral.posicion(),
                filaGeneral == null ? 0 : filaGeneral.total(),
                filaGeneral == null ? null : filaGeneral.promedioOponente(),
                filaGeneral == null ? 0 : filaGeneral.fechasJugadas(), disputadas,
                total, total.porcentajeVictorias(), porTienda, historial);
    }

    /** Enfrentamientos del jugador (de todas sus cuentas), filtrables por tienda y/o por fecha. */
    public List<PartidoJugadorResponse> partidos(long jugadorId, Long tiendaId, Long fechaId) {
        Map<Long, Jugador> principal = principales();
        Set<Long> cuentas = cuentasDe(principal, principalDe(principal, jugadorId));
        return partidos.listarDeJugadores(cuentas).stream()
                .filter(p -> tiendaId == null || p.getFecha().getTienda().getId().equals(tiendaId))
                .filter(p -> fechaId == null || p.getFecha().getId().equals(fechaId))
                .map(p -> partidoDesde(p, cuentas, principal))
                .toList();
    }

    /** Historial entre dos jugadores. */
    public CaraACaraResponse caraACara(long jugadorId, long rivalId) {
        Map<Long, Jugador> principal = principales();
        Jugador jugador = principalDe(principal, jugadorId);
        Jugador rival = principalDe(principal, rivalId);
        if (jugador.equals(rival)) {
            throw new DatoInvalidoException("Son el mismo jugador");
        }
        Set<Long> cuentasJugador = cuentasDe(principal, jugador);
        Set<Long> cuentasRival = cuentasDe(principal, rival);

        List<Partido> entreEllos = partidos.listarDeJugadores(cuentasJugador).stream()
                .filter(p -> p.getJugadorB() != null)
                .filter(p -> cuentasRival.contains(p.getJugadorA().getId())
                        || cuentasRival.contains(p.getJugadorB().getId()))
                .toList();

        int victoriasJugador = 0, victoriasRival = 0, empates = 0;
        for (Partido p : entreEllos) {
            switch (resultadoPara(p, cuentasJugador)) {
                case VICTORIA -> victoriasJugador++;
                case DERROTA -> victoriasRival++;
                case EMPATE -> empates++;
                default -> { }
            }
        }

        Map<Long, FilaTablaGeneral> general = tablaGeneralPorJugador();
        return new CaraACaraResponse(
                lado(jugador, victoriasJugador, general.get(jugador.getId())),
                lado(rival, victoriasRival, general.get(rival.getId())),
                empates,
                entreEllos.stream().map(p -> partidoDesde(p, cuentasJugador, principal)).toList());
    }

    // ----------------------------------------------------------------- helpers

    /** Para cada jugador, su principal (él mismo si no está unido a nadie). */
    private Map<Long, Jugador> principales() {
        Map<Long, Jugador> porId = jugadores.listarTodos().stream()
                .collect(Collectors.toMap(Jugador::getId, Function.identity()));
        Map<Long, Jugador> principal = new HashMap<>();
        for (Jugador j : porId.values()) {
            Jugador actual = j;
            for (int pasos = 0; actual.getUnidoA() != null && pasos < porId.size(); pasos++) {
                actual = porId.get(actual.getUnidoA().getId());
            }
            principal.put(j.getId(), actual);
        }
        return principal;
    }

    private static Jugador principalDe(Map<Long, Jugador> principal, long jugadorId) {
        Jugador j = principal.get(jugadorId);
        if (j == null) {
            throw new NoEncontradoException("No existe el jugador " + jugadorId);
        }
        return j;
    }

    /** El principal y todas las cuentas unidas a él. */
    private static Set<Long> cuentasDe(Map<Long, Jugador> principal, Jugador jugador) {
        return principal.entrySet().stream()
                .filter(e -> e.getValue().getId().equals(jugador.getId()))
                .map(Map.Entry::getKey)
                .collect(Collectors.toUnmodifiableSet());
    }

    private static JugadorRef ref(Map<Long, Jugador> principal, Jugador jugador) {
        Jugador p = principal.getOrDefault(jugador.getId(), jugador);
        return new JugadorRef(p.getId(), p.getNombre());
    }

    private Map<Long, FilaTablaGeneral> tablaGeneralPorJugador() {
        return tablas.tablaGeneral().filas().stream()
                .collect(Collectors.toMap(FilaTablaGeneral::jugadorId, Function.identity()));
    }

    private static CaraACaraResponse.Lado lado(Jugador j, int victorias, FilaTablaGeneral fila) {
        return new CaraACaraResponse.Lado(new JugadorRef(j.getId(), j.getNombre()), victorias,
                fila == null ? null : fila.posicion(), fila == null ? 0 : fila.total());
    }

    /** Resultado de un partido visto desde un conjunto de cuentas (un jugador y sus cuentas unidas). */
    static ResultadoPartido resultadoPara(Partido p, Set<Long> cuentas) {
        if (p.getJugadorB() == null) {
            return ResultadoPartido.BYE;
        }
        if (p.isEnJuego()) {
            return ResultadoPartido.EN_JUEGO;
        }
        if (p.getGanador() == null) {
            return ResultadoPartido.EMPATE;
        }
        return cuentas.contains(p.getGanador().getId()) ? ResultadoPartido.VICTORIA : ResultadoPartido.DERROTA;
    }

    private static void sumar(Map<Long, Balance> balances, Long clave, ResultadoPartido resultado) {
        balances.merge(clave, Balance.VACIO.sumar(resultado), (a, b) -> a.sumar(resultado));
    }

    private static PartidoResponse partidoDeLaFecha(Partido p, Map<Long, Jugador> principal) {
        return new PartidoResponse(p.getMesa(), ref(principal, p.getJugadorA()),
                p.getJugadorB() == null ? null : ref(principal, p.getJugadorB()),
                p.getGanador() == null ? null : ref(principal, p.getGanador()).id(),
                resultadoPara(p, Set.of(p.getJugadorA().getId())), p.getGamesGanador(), p.getGamesPerdedor());
    }

    private static PartidoJugadorResponse partidoDesde(Partido p, Set<Long> cuentas, Map<Long, Jugador> principal) {
        Jugador rival = cuentas.contains(p.getJugadorA().getId()) ? p.getJugadorB() : p.getJugadorA();
        ResultadoPartido resultado = resultadoPara(p, cuentas);
        Integer aFavor = null, enContra = null;
        if (resultado == ResultadoPartido.VICTORIA) {
            aFavor = p.getGamesGanador();
            enContra = p.getGamesPerdedor();
        } else if (resultado == ResultadoPartido.DERROTA) {
            aFavor = p.getGamesPerdedor();
            enContra = p.getGamesGanador();
        }
        Fecha f = p.getFecha();
        return new PartidoJugadorResponse(f.getId(), f.getSemana().getNumero(), f.getTienda().getId(),
                f.getTienda().getNombre(), p.getRonda(), p.getEtiquetaRonda(), p.getMesa(),
                rival == null ? null : ref(principal, rival), resultado, aFavor, enContra);
    }

    static String normalizar(String texto) {
        return Normalizer.normalize(Objects.requireNonNullElse(texto, ""), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .trim();
    }
}
