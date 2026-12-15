package com.lairen.torneo.service;

import com.lairen.torneo.dto.publico.Balance;
import com.lairen.torneo.dto.publico.FechaDetalleResponse;
import com.lairen.torneo.dto.publico.FechaDetalleResponse.FilaStanding;
import com.lairen.torneo.dto.publico.FechaDetalleResponse.Ronda;
import com.lairen.torneo.dto.publico.FechaPublicaResponse;
import com.lairen.torneo.dto.publico.JugadorRef;
import com.lairen.torneo.dto.publico.PremioResponse;
import com.lairen.torneo.dto.publico.TablaResponse;
import com.lairen.torneo.dto.publico.TiendaResponse;
import com.lairen.torneo.entity.EstadoFecha;
import com.lairen.torneo.entity.Fecha;
import com.lairen.torneo.entity.Jugador;
import com.lairen.torneo.entity.Partido;
import com.lairen.torneo.repository.FechaRepository;
import com.lairen.torneo.repository.JugadorRepository;
import com.lairen.torneo.repository.PartidoRepository;
import com.lairen.torneo.repository.PremioFechaRepository;
import com.lairen.torneo.repository.ResultadoFechaRepository;
import com.lairen.torneo.repository.TiendaRepository;
import com.lairen.torneo.service.tabla.FilaTabla;
import com.lairen.torneo.service.tabla.FilaTablaGeneral;
import com.lairen.torneo.service.tabla.TablaGeneral;
import com.lairen.torneo.service.tabla.TablaTienda;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Consultas públicas (sin login) de tiendas, tablas y fechas. Las de jugadores están en
 * {@link JugadorConsultaService}. Los jugadores unidos se muestran siempre como su principal.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ConsultaService {

    private final TablaService tablas;
    private final TiendaRepository tiendas;
    private final FechaRepository fechas;
    private final JugadorRepository jugadores;
    private final ResultadoFechaRepository resultados;
    private final PartidoRepository partidos;
    private final PremioFechaRepository premios;

    // ------------------------------------------------------------------ tablas

    public List<TiendaResponse> tiendas() {
        return tiendas.listarDelTorneo().stream()
                .map(TiendaResponse::de)
                .toList();
    }

    public TablaResponse tablaGeneral() {
        TablaGeneral tabla = tablas.tablaGeneral();
        return new TablaResponse(null, null, null, tabla.provisoria(),
                tabla.filas().stream().map(ConsultaService::fila).toList());
    }

    public TablaResponse tablaTienda(long tiendaId) {
        TablaTienda tabla = tablas.tablaTienda(tiendaId);
        return new TablaResponse(tabla.tiendaId(), tabla.tienda(), tabla.regla(), tabla.provisoria(),
                tabla.filas().stream().map(ConsultaService::fila).toList());
    }

    private static TablaResponse.Fila fila(FilaTablaGeneral f) {
        return new TablaResponse.Fila(f.posicion(), new JugadorRef(f.jugadorId(), f.nombre()),
                f.fechasJugadas(), f.total(), f.promedioOponente());
    }

    private static TablaResponse.Fila fila(FilaTabla f) {
        return new TablaResponse.Fila(f.posicion(), new JugadorRef(f.jugadorId(), f.nombre()),
                f.fechasJugadas(), f.total(), f.promedioOponente());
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
        Unidos unidos = Unidos.de(jugadores.listarTodos());
        List<Partido> deLaFecha = partidos.listarPorFecha(fechaId);

        List<Ronda> rondas = rondas(deLaFecha, unidos);
        Integer rondaActual = rondas.isEmpty() ? null : rondas.getLast().ronda();
        List<PremioResponse> premiosDeLaFecha = premios.listarPorFecha(fechaId).stream().map(PremioResponse::de).toList();
        return new FechaDetalleResponse(FechaPublicaResponse.de(fecha), rondaActual,
                standing(fechaId, deLaFecha, unidos), rondas, premiosDeLaFecha);
    }

    /** El standing guardado de la fecha, con el balance de cada uno en ella. */
    private List<FilaStanding> standing(long fechaId, List<Partido> deLaFecha, Unidos unidos) {
        Map<Long, Balance> balances = balancesPorCuenta(deLaFecha);
        return resultados.listarPorFecha(fechaId).stream()
                .map(r -> new FilaStanding(r.getPosicion(), unidos.ref(r.getJugador()), r.getPuntos(),
                        r.getDatoOponente(), balances.getOrDefault(r.getJugador().getId(), Balance.VACIO)))
                .toList();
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

    /** Las rondas en orden, cada una con sus mesas ordenadas. */
    private static List<Ronda> rondas(List<Partido> deLaFecha, Unidos unidos) {
        Map<Integer, List<Partido>> porRonda = deLaFecha.stream()
                .collect(Collectors.groupingBy(Partido::getRonda, LinkedHashMap::new, Collectors.toList()));
        return porRonda.values().stream()
                .map(ps -> new Ronda(ps.getFirst().getRonda(), ps.getFirst().getEtiquetaRonda(), ps.stream()
                        .sorted(Comparator.comparing(Partido::getMesa, Comparator.nullsLast(Comparator.naturalOrder())))
                        .map(p -> VistaPartidos.deLaFecha(p, unidos))
                        .toList()))
                .toList();
    }
}
