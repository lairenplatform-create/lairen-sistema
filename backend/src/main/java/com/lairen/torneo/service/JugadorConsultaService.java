package com.lairen.torneo.service;

import com.lairen.torneo.dto.publico.Balance;
import com.lairen.torneo.dto.publico.CaraACaraResponse;
import com.lairen.torneo.dto.publico.JugadorBusquedaResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.dto.publico.PartidoJugadorResponse;
import com.lairen.torneo.dto.publico.PerfilResponse;
import com.lairen.torneo.dto.publico.PerfilResponse.FechaJugada;
import com.lairen.torneo.dto.publico.PerfilResponse.PorTienda;
import com.lairen.torneo.dto.publico.ResultadoPartido;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.entity.Tienda;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.FilaTabla.FechaDeJugador;
import com.lairen.torneo.service.tabla.FilaTablaGeneral;
import java.text.Normalizer;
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
    private final FechaRepository fechas;
    private final JugadorRepository jugadores;
    private final PartidoRepository partidos;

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
        Map<Long, Fecha> fechaPorId = fechas.listarTodasEnOrden().stream()
                .collect(Collectors.toMap(Fecha::getId, Function.identity()));

        List<Partido> suyos = partidos.listarDeJugadores(cuentas);
        Balance total = Balance.VACIO;
        for (Partido p : suyos) {
            total = total.sumar(VistaPartidos.resultadoPara(p, cuentas));
        }
        List<FechaJugada> historial = historial(general, fechaPorId, balancesPorFecha(suyos, cuentas));

        return new PerfilResponse(jugador.getId(), jugador.getNombre(),
                general == null ? null : general.posicion(),
                general == null ? 0 : general.total(),
                general == null ? null : general.promedioOponente(),
                general == null ? 0 : general.fechasJugadas(), disputadas(fechaPorId.values()),
                total, total.porcentajeVictorias(), porTienda(jugador, historial), historial);
    }

    /** Fechas que se jugaron en el torneo: terminadas o en curso. */
    private static int disputadas(Iterable<Fecha> todas) {
        int n = 0;
        for (Fecha f : todas) {
            if (f.getEstado() == EstadoFecha.TERMINADA || f.getEstado() == EstadoFecha.EN_CURSO) {
                n++;
            }
        }
        return n;
    }

    private static Map<Long, Balance> balancesPorFecha(List<Partido> suyos, Set<Long> cuentas) {
        Map<Long, Balance> porFecha = new HashMap<>();
        suyos.forEach(p -> VistaPartidos.sumar(porFecha, p.getFecha().getId(), VistaPartidos.resultadoPara(p, cuentas)));
        return porFecha;
    }

    /** Las fechas que jugó (sin las ausencias), de la más reciente a la más vieja. */
    private static List<FechaJugada> historial(FilaTablaGeneral general, Map<Long, Fecha> fechaPorId,
                                               Map<Long, Balance> balancePorFecha) {
        if (general == null) {
            return List.of();
        }
        List<FechaJugada> historial = new ArrayList<>();
        for (FilaTablaGeneral.SemanaDeJugador semana : general.semanas()) {
            for (FechaDeJugador fd : semana.fechas()) {
                if (!fd.ausente()) {
                    Fecha f = fechaPorId.get(fd.fechaId());
                    historial.add(new FechaJugada(f.getId(), f.getSemana().getNumero(), f.getTienda().getId(),
                            f.getTienda().getNombre(), f.getDia(), f.getEstado(), fd.posicion(), fd.puntos(),
                            balancePorFecha.getOrDefault(f.getId(), Balance.VACIO), fd.descartada()));
                }
            }
        }
        Collections.reverse(historial);
        return historial;
    }

    /** Puntos brutos en cada tienda, qué parte del total son, y su puesto en la tabla de esa tienda. */
    private List<PorTienda> porTienda(Jugador jugador, List<FechaJugada> historial) {
        Map<Long, Integer> brutos = historial.stream()
                .collect(Collectors.groupingBy(FechaJugada::tiendaId, Collectors.summingInt(FechaJugada::puntos)));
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

    /** Enfrentamientos del jugador (de todas sus cuentas), filtrables por tienda y/o por fecha. */
    public List<PartidoJugadorResponse> partidos(long jugadorId, Long tiendaId, Long fechaId) {
        Unidos unidos = Unidos.de(jugadores.listarTodos());
        Set<Long> cuentas = unidos.cuentasDe(unidos.principalDe(jugadorId));
        return partidos.listarDeJugadores(cuentas).stream()
                .filter(p -> tiendaId == null || p.getFecha().getTienda().getId().equals(tiendaId))
                .filter(p -> fechaId == null || p.getFecha().getId().equals(fechaId))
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
